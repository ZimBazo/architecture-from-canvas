import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, SquaresFour } from '@phosphor-icons/react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStoreApi,
  type AriaLabelConfig,
  type Connection,
  type Edge,
  type HandleType,
  type Node,
  type NodeTypes,
  type OnConnectStartParams,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { useStore } from '../store';
import { BLOCK_TYPE_ORDER, BLOCK_TYPES, type BlockType, type Project } from '../types';
import { BlockNode, type BlockFlowNode } from './BlockNode';
import { Palette, PaletteList } from './Palette';
import { btnPrimary, cx, Modal, showToast } from './ui';

const nodeTypes: NodeTypes = { block: BlockNode };

const EMPTY_BLOCKS: Project['blocks'] = [];
const EMPTY_LINKS: Project['links'] = [];
const DRAG_PREVIEW_WIDTH = 256;
const DRAG_PREVIEW_HEIGHT = 67;

/**
 * Русские подписи для скринридера (аудит 03, P2: React Flow говорит по-английски).
 * Ключи — из defaultAriaLabelConfig @xyflow/system.
 */
const ARIA_LABELS: AriaLabelConfig = {
  'node.a11yDescription.default':
    'Нажми Enter или пробел, чтобы выделить блок. Delete — удалить, Esc — отмена.',
  'node.a11yDescription.keyboardDisabled':
    'Нажми Enter или пробел, чтобы выделить блок. Стрелками можно двигать блок. Delete — удалить, Esc — отмена.',
  'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }) => {
    const ru: Record<string, string> = {
      up: 'вверх',
      down: 'вниз',
      left: 'влево',
      right: 'вправо',
    };
    return `Блок перемещён ${ru[direction] ?? direction}. Новая позиция: x ${x}, y ${y}`;
  },
  'edge.a11yDescription.default':
    'Нажми Enter или пробел, чтобы выделить стрелку. Delete — удалить, Esc — отмена.',
  'controls.ariaLabel': 'Панель управления холстом',
  'controls.zoomIn.ariaLabel': 'Приблизить',
  'controls.zoomOut.ariaLabel': 'Отдалить',
  'controls.fitView.ariaLabel': 'Показать весь холст',
  'controls.interactive.ariaLabel': 'Включить или выключить перетаскивание блоков',
  'minimap.ariaLabel': 'Мини-карта холста',
  'handle.ariaLabel': 'Точка соединения',
};

function CanvasInner({ projectId }: { projectId: string }) {
  const rf = useReactFlow();
  const storeApi = useStoreApi();
  const project = useStore((s) => s.projects[projectId]);
  const selectedBlockId = useStore((s) => s.selectedBlockId);
  const addBlock = useStore((s) => s.addBlock);
  const moveBlock = useStore((s) => s.moveBlock);
  const removeBlock = useStore((s) => s.removeBlock);
  const addLink = useStore((s) => s.addLink);
  const removeLink = useStore((s) => s.removeLink);
  const selectBlock = useStore((s) => s.selectBlock);

  const blocks = project?.blocks ?? EMPTY_BLOCKS;
  const links = project?.links ?? EMPTY_LINKS;

  const [nodes, setNodes, onNodesChange] = useNodesState<BlockFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // мобильная палитра-оверлей (<md): боковая палитра скрыта, открывается кнопкой
  const [paletteOpen, setPaletteOpen] = useState(false);
  // режим «клик по хэндлу → клик по блоку» — альтернатива перетаскиванию (WCAG 2.5.7)
  const [clickConnecting, setClickConnecting] = useState(false);
  const [pendingHandle, setPendingHandle] = useState<HandleType | null>(null);
  const clickConnectRef = useRef<{ nodeId: string; handleType: HandleType } | null>(null);
  const flowWrapRef = useRef<HTMLDivElement | null>(null);
  // призрак блока под курсором при перетаскивании из палитры (аудит 03, P2):
  // позиция меняется через style у ref, чтобы частый dragover не перерисовывал холст
  const ghostRef = useRef<HTMLDivElement | null>(null);

  // призрак исчезает при любом исходе перетаскивания (дроп мимо холста, Esc, отмена)
  useEffect(() => {
    const hideGhost = () => {
      if (ghostRef.current) ghostRef.current.style.display = 'none';
    };
    window.addEventListener('dragend', hideGhost);
    window.addEventListener('drop', hideGhost);
    return () => {
      window.removeEventListener('dragend', hideGhost);
      window.removeEventListener('drop', hideGhost);
    };
  }, []);

  // Холст — отражение стора, но обновление ТОЧЕЧНОЕ (аудит 04, F4 / «You Might Not Need an Effect»):
  // данные ноды ссылаются на объект блока из стора, поэтому при наборе текста в инспекторе
  // меняется только data одной ноды (BlockNode в memo), а позиции и drag не затрагиваются.
  useEffect(() => {
    setNodes((nds) => {
      const byId = new Map(blocks.map((b) => [b.id, b]));
      let changed = false;
      const kept: BlockFlowNode[] = [];
      for (const n of nds) {
        const b = byId.get(n.id);
        if (!b) {
          changed = true; // блок удалён из стора
          continue;
        }
        byId.delete(n.id);
        if (n.data.block !== b) {
          changed = true;
          const ariaLabel = b.title.trim() || 'Без названия';
          kept.push(n.ariaLabel === ariaLabel ? { ...n, data: { block: b } } : { ...n, data: { block: b }, ariaLabel });
        } else {
          kept.push(n);
        }
      }
      const added = Array.from(byId.values()).map((b): BlockFlowNode => ({
        id: b.id,
        type: 'block',
        position: b.position,
        data: { block: b },
        // узел со своим именем вместо безымянной группы (аудит 03, P2)
        ariaLabel: b.title.trim() || 'Без названия',
      }));
      if (added.length > 0) changed = true;
      return changed ? [...kept, ...added] : nds;
    });
  }, [blocks, setNodes]);

  // выделение: React Flow управляет node.selected мышью/клавиатурой, стор — только
  // источник истины для инспектора; синхронизируем точечно и без лишних ре-созданий
  useEffect(() => {
    setNodes((nds) => {
      let changed = false;
      const next = nds.map((n) => {
        const selected = n.id === selectedBlockId;
        if (n.selected === selected) return n;
        changed = true;
        return { ...n, selected };
      });
      return changed ? next : nds;
    });
  }, [selectedBlockId, setNodes]);

  useEffect(() => {
    setEdges(
      links.map((l) => ({
        id: l.id,
        source: l.from,
        target: l.to,
        type: 'smoothstep',
        // подпись связи из модели теперь рендерится (аудит 02, P1: «поле label хранится,
        // UI молчит»); цвет подписи/подложки и обводка рёбер заданы в index.css через
        // --xy-* токены. Цвет стрелки обязан совпадать с ребром: дефолтный маркер красится
        // инлайново (#b1b1b7) и перебил бы CSS-переменную.
        label: l.label ?? undefined,
        labelShowBg: true,
        labelBgPadding: [6, 2] as [number, number],
        labelBgBorderRadius: 4,
        markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--color-ink-faint, #71717a)' },
      })),
    );
  }, [links, setEdges]);

  // позиция фиксируется в сторе по окончании перетаскивания
  const onNodeDragStop = useCallback(
    (_event: unknown, node: BlockFlowNode) => {
      moveBlock(projectId, node.id, node.position);
    },
    [projectId, moveBlock],
  );

  const onSelectionChange = useCallback(
    ({ nodes: selectedNodes }: OnSelectionChangeParams) => {
      const first = selectedNodes.find((n) => n.type === 'block');
      selectBlock(first ? first.id : null);
    },
    [selectBlock],
  );

  /** Точная обратная связь на соединение: самосвязь и дубликат не проходят молча (аудит 03, P2). */
  const tryAddLink = useCallback(
    (from: string, to: string): boolean => {
      if (from === to) {
        showToast('Нельзя соединить блок с самим собой');
        return false;
      }
      const p = useStore.getState().projects[projectId];
      if (p?.links.some((l) => l.from === from && l.to === to)) {
        showToast('Эти блоки уже соединены');
        return false;
      }
      addLink(projectId, from, to);
      return true;
    },
    [projectId, addLink],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      if (c.source && c.target) tryAddLink(c.source, c.target);
    },
    [tryAddLink],
  );

  // Встроенный click-connect React Flow (connectOnClick): первый клик по хэндлу начинает
  // соединение. Дорисовываем главное удобство из аудита — клик по БЛОКУ завершает его.
  const onClickConnectStart = useCallback((_event: unknown, params: OnConnectStartParams) => {
    if (!params.nodeId || !params.handleType) return;
    clickConnectRef.current = { nodeId: params.nodeId, handleType: params.handleType };
    setPendingHandle(params.handleType);
    setClickConnecting(true);
  }, []);

  const finishClickConnect = useCallback(() => {
    clickConnectRef.current = null;
    setClickConnecting(false);
    setPendingHandle(null);
  }, []);

  const onClickConnectEnd = useCallback(() => {
    // соединение завершено кликом по хэндлу (onConnect уже вызван) или отменено кликом по фону
    finishClickConnect();
  }, [finishClickConnect]);

  // Esc — отмена режима соединения
  useEffect(() => {
    if (!clickConnecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      finishClickConnect();
      storeApi.setState({ connectionClickStartHandle: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clickConnecting, finishClickConnect, storeApi]);

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      const pending = clickConnectRef.current;
      if (!pending) return;
      if (node.id !== pending.nodeId) {
        const from = pending.handleType === 'source' ? pending.nodeId : node.id;
        const to = pending.handleType === 'source' ? node.id : pending.nodeId;
        tryAddLink(from, to);
      } else {
        showToast('Нельзя соединить блок с самим собой');
      }
      finishClickConnect();
      storeApi.setState({ connectionClickStartHandle: null });
    },
    [tryAddLink, finishClickConnect, storeApi],
  );

  const onPaneClick = useCallback(() => {
    // клик по пустому месту тоже снимает режим соединения
    if (clickConnectRef.current) {
      finishClickConnect();
    }
  }, [finishClickConnect]);

  const onNodesDelete = useCallback(
    (ns: BlockFlowNode[]) => {
      ns.forEach((n) => removeBlock(projectId, n.id));
    },
    [projectId, removeBlock],
  );

  const onEdgesDelete = useCallback(
    (es: Edge[]) => {
      es.forEach((e) => removeLink(projectId, e.id));
    },
    [projectId, removeLink],
  );

  const addAt = useCallback(
    (type: BlockType, screenX: number, screenY: number) => {
      const pos = rf.screenToFlowPosition({ x: screenX, y: screenY });
      addBlock(projectId, type, {
        x: pos.x - DRAG_PREVIEW_WIDTH / 2,
        y: pos.y - DRAG_PREVIEW_HEIGHT / 2,
      });
    },
    [rf, projectId, addBlock],
  );

  // клик по палитре: блок появляется в центре ВИДИМОЙ области холста
  // (а не окна целиком — палитра и инспектор смещают видимую зону)
  const addAtCenter = useCallback(
    (type: BlockType) => {
      const rect = flowWrapRef.current?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      addAt(type, x, y);
    },
    [addAt],
  );

  const nodeColor = useCallback((n: Node) => {
    const b = (n as BlockFlowNode).data?.block;
    return b ? BLOCK_TYPES[b.type].minimap : BLOCK_TYPES.note.minimap;
  }, []);

  const dropHandler = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('application/archcanvas-block') as BlockType;
      if (!(type in BLOCK_TYPES)) return;
      addAt(type, e.clientX, e.clientY);
    },
    [addAt],
  );

  return (
    <div className="flex min-w-0 flex-1">
      <Palette onAdd={addAtCenter} />
      <div
        ref={flowWrapRef}
        className="relative min-w-0 flex-1"
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          // призрак следует за курсором — место падения блока видно до дропа (аудит 03, P2)
          const g = ghostRef.current;
          if (g) {
            const zoom = rf.getZoom();
            g.style.display = 'block';
            g.style.transformOrigin = 'top left';
            // React Flow scales the dropped node with canvas zoom; scale the fixed ghost
            // the same way so its outline stays aligned with the node at every zoom level.
            g.style.transform = `translate(${e.clientX - (DRAG_PREVIEW_WIDTH / 2) * zoom}px, ${e.clientY - (DRAG_PREVIEW_HEIGHT / 2) * zoom}px) scale(${zoom})`;
          }
        }}
        onDragLeave={(e) => {
          // уход внутрь дочерних элементов — не выход с холста
          if (e.relatedTarget instanceof window.Node && e.currentTarget.contains(e.relatedTarget))
            return;
          if (ghostRef.current) ghostRef.current.style.display = 'none';
        }}
        onDrop={dropHandler}
      >
        {/* полупрозрачный силуэт блока при drag-and-drop; fixed — координаты курсора уже вьюпортные.
            Чернильный пунктир вместо индиго: индиго на холсте зарезервировано за выделением (аудит 02) */}
        <div
          ref={ghostRef}
          style={{ display: 'none', width: DRAG_PREVIEW_WIDTH, height: DRAG_PREVIEW_HEIGHT }}
          aria-hidden="true"
          className="theme-canvas-ghost pointer-events-none fixed left-0 top-0 z-30 rounded-xl border-2 border-dashed border-zinc-500 bg-white/70"
        />
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onClickConnectStart={onClickConnectStart}
          onClickConnectEnd={onClickConnectEnd}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onSelectionChange={onSelectionChange}
          onNodesDelete={onNodesDelete}
          onEdgesDelete={onEdgesDelete}
          deleteKeyCode={['Backspace', 'Delete']}
          // цвет/толщина рёбер и стрелок — через --xy-* токены в index.css (аудит 02, «Холст»);
          // colorMode="light" — тёмная тема осознанно не входит в v1 (аудит 02, P3)
          colorMode="light"
          ariaLabelConfig={ARIA_LABELS}
          proOptions={{ hideAttribution: true }}
          className={cx(clickConnecting && 'is-connecting')}
          fitView
        >
          {/* мягкая «миллиметровка»: шаг 24 (кратен 8), точки 2px zinc-300 */}
          <Background variant={BackgroundVariant.Dots} gap={24} size={2} />
          <Controls showInteractive={false} />
          {blocks.length > 0 && <MiniMap pannable zoomable nodeColor={nodeColor} />}
        </ReactFlow>

        {/* мобильная кнопка палитры: боковая палитра скрыта на узких экранах */}
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 shadow-node transition hover:border-zinc-400 hover:bg-zinc-50 md:hidden"
        >
          <Plus size={14} weight="bold" /> Блок
        </button>

        {clickConnecting && (
          <div
            className="pointer-events-none absolute left-1/2 top-3 z-30 max-w-[90%] -translate-x-1/2"
            role="status"
          >
            <p className="rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-white shadow-overlay">
              {pendingHandle === 'source'
                ? 'Кликни блок, к которому ведёт стрелка. Esc — отмена.'
                : 'Кликни блок, от которого ведёт стрелка. Esc — отмена.'}
            </p>
          </div>
        )}

        {blocks.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="theme-canvas-empty pointer-events-auto rounded-xl border-2 border-dashed border-zinc-300 bg-white/90 px-8 py-6 text-center">
              <SquaresFour size={22} aria-hidden className="mx-auto text-zinc-400" />
              <p className="mt-2 text-sm font-bold text-zinc-600">Пустой холст</p>
              <button
                type="button"
                className={cx(btnPrimary, 'mt-3')}
                onClick={() => addAtCenter(BLOCK_TYPE_ORDER[0])}
              >
                Создать первый блок
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        title="Блоки"
        width="max-w-sm"
      >
        <PaletteList
          onAdd={(type) => {
            addAtCenter(type);
            setPaletteOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}

export function Canvas({ projectId }: { projectId: string }) {
  return (
    <ReactFlowProvider>
      <CanvasInner projectId={projectId} />
    </ReactFlowProvider>
  );
}

// @vitest-environment happy-dom
// Стор обёрнут в persist поверх localStorage — тестам нужно DOM-окружение.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { migratePersisted, useStore, type UndoAction } from './store';
import { DEFAULT_LLM } from './types';

function resetState(): void {
  useStore.setState({
    projects: {},
    llm: DEFAULT_LLM,
    openProjectId: null,
    featureMode: false,
    selectedBlockId: null,
    undoStack: [],
  });
}

beforeEach(resetState);

/** Проект с двумя связанными блоками. */
function makeFixture(): { projectId: string; b1: string; b2: string; linkId: string | null } {
  const store = useStore.getState();
  const projectId = store.createProject('Тест', 'web');
  const b1 = store.addBlock(projectId, 'source', { x: 0, y: 0 });
  const b2 = store.addBlock(projectId, 'screen', { x: 100, y: 0 });
  store.updateBlock(projectId, b1, { title: 'Источник' });
  store.updateBlock(projectId, b2, { title: 'Экран' });
  const linkId = store.addLink(projectId, b1, b2);
  return { projectId, b1, b2, linkId };
}

describe('undo удалений (аудит 03, P0)', () => {
  it('removeBlock каскадно убирает связи, undo возвращает блок и его связи', () => {
    const { projectId, b1, b2, linkId } = makeFixture();
    expect(linkId).not.toBeNull();

    useStore.getState().removeBlock(projectId, b1);
    let p = useStore.getState().projects[projectId];
    expect(p.blocks.map((b) => b.id)).toEqual([b2]);
    expect(p.links).toHaveLength(0);
    expect(useStore.getState().undoStack).toHaveLength(1);

    const action: UndoAction | null = useStore.getState().undo();
    expect(action?.kind).toBe('removeBlock');
    p = useStore.getState().projects[projectId];
    expect(p.blocks.map((b) => b.id)).toEqual([b2, b1]);
    expect(p.links).toHaveLength(1);
    expect(p.links[0]?.id).toBe(linkId);
    // восстановленный блок снова выделен
    expect(useStore.getState().selectedBlockId).toBe(b1);
    expect(useStore.getState().undoStack).toHaveLength(0);
  });

  it('removeLink: undo восстанавливает связь', () => {
    const { projectId, linkId } = makeFixture();
    useStore.getState().removeLink(projectId, linkId!);
    expect(useStore.getState().projects[projectId].links).toHaveLength(0);

    const action = useStore.getState().undo();
    expect(action?.kind).toBe('removeLink');
    expect(useStore.getState().projects[projectId].links).toHaveLength(1);
  });

  it('undo при пустом стеке возвращает null и не меняет состояние', () => {
    const { projectId, b1 } = makeFixture();
    const before = useStore.getState().projects[projectId];
    expect(useStore.getState().undo()).toBeNull();
    expect(useStore.getState().projects[projectId]).toBe(before);
    expect(useStore.getState().projects[projectId].blocks[0]?.id).toBe(b1);
  });

  it('стек ограничен последними 50 действиями', () => {
    const store = useStore.getState();
    const projectId = store.createProject('Много блоков', 'web');
    const ids = Array.from({ length: 60 }, (_, i) =>
      useStore.getState().addBlock(projectId, 'note', { x: i, y: 0 }),
    );
    for (const id of ids) useStore.getState().removeBlock(projectId, id);
    expect(useStore.getState().undoStack).toHaveLength(50);
    // последний undo возвращает последний удалённый блок
    useStore.getState().undo();
    expect(useStore.getState().projects[projectId].blocks.map((b) => b.id)).toEqual([ids[59]]);
  });

  it('после deleteProject отменять нечего: undo-действия удалённого проекта вычищены', () => {
    const { projectId, b1 } = makeFixture();
    useStore.getState().removeBlock(projectId, b1);
    useStore.getState().deleteProject(projectId);
    expect(useStore.getState().projects[projectId]).toBeUndefined();
    // удалять проект могли именно ради отката — оставлять его undo-записи нельзя
    expect(useStore.getState().undoStack).toHaveLength(0);
    expect(useStore.getState().undo()).toBeNull();
  });

  it('deleteProject и openProject/closeProject чистят undo-стек', () => {
    const { projectId, b1 } = makeFixture();
    useStore.getState().removeBlock(projectId, b1);
    useStore.getState().closeProject();
    expect(useStore.getState().undoStack).toHaveLength(0);

    const second = makeFixture();
    useStore.getState().removeBlock(second.projectId, second.b1);
    useStore.getState().deleteProject(second.projectId);
    expect(useStore.getState().undoStack).toHaveLength(0);

    makeFixture();
    useStore.getState().removeBlock(projectId, b1);
    useStore.getState().openProject(projectId);
    expect(useStore.getState().undoStack).toHaveLength(0);
  });
});

describe('migratePersisted (аудит 04, F5/F8)', () => {
  it('v0 → v1: нормализует проекты (label связей, дубликаты id) и достраивает llm дефолтами', () => {
    const out = migratePersisted(
      {
        projects: {
          p1: {
            id: 'p1',
            name: 'X',
            goal: '',
            platform: 'web',
            blocks: [
              { id: 'b1', type: 'screen', title: 'A', description: '', position: { x: 0, y: 0 } },
              { id: 'b2', type: 'note', title: 'B', description: '', position: { x: 1, y: 0 } },
              { id: 'b2', type: 'note', title: 'дубль', description: '', position: { x: 2, y: 0 } },
            ],
            links: [{ id: 'l1', from: 'b1', to: 'b2', label: 'еженедельно' }],
            createdAt: 1,
            updatedAt: 1,
          },
        },
        llm: { apiKey: 'abc' },
        openProjectId: 'p1',
      },
      0,
    );
    expect(out.projects.p1.blocks).toHaveLength(2);
    expect(out.projects.p1.links[0]?.label).toBe('еженедельно');
    expect(out.llm).toEqual({ ...DEFAULT_LLM, apiKey: 'abc' });
    expect(out.openProjectId).toBe('p1');
  });

  it('мусор вместо данных не роняет миграцию', () => {
    const out = migratePersisted({ projects: 'мусор', llm: null, openProjectId: 5 }, 0);
    expect(out.projects).toEqual({});
    expect(out.llm).toEqual(DEFAULT_LLM);
    expect(out.openProjectId).toBeNull();
  });

  it('гидрация прогоняет старые сохранённые данные через миграцию', async () => {
    // сбрасываем реестр модулей: стор создастся заново и гидрируется из засеянного localStorage
    vi.resetModules();
    localStorage.clear();
    localStorage.setItem(
      'archcanvas-v1',
      JSON.stringify({
        state: {
          projects: {
            p1: {
              id: 'p1',
              name: 'X',
              platform: 'нет такой платформы',
              blocks: [{ id: 'b1', type: 'screen', title: 'A', position: { x: 0, y: 0 } }],
              links: [],
            },
          },
          llm: { apiKey: 'k' },
          openProjectId: 'p1',
        },
        version: 0,
      }),
    );
    const { useStore: rehydrated } = await import('./store');
    const p = rehydrated.getState().projects.p1;
    expect(p.platform).toBe('any'); // незнакомая платформа → безопасное значение
    expect(rehydrated.getState().llm.model).toBe(DEFAULT_LLM.model);
  });
});

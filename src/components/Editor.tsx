import {
  ArrowLeft,
  Check,
  DotsThree,
  DownloadSimple,
  Lightning,
  Plus,
  Question,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { useSaveStatus, useStore, type UndoAction } from '../store';
import { PLATFORMS } from '../types';
import { exportProjectFile } from '../lib/io';
import type { CompileTarget } from '../lib/compiler';
import { Canvas } from './Canvas';
import { HOWTO_STEPS, Inspector } from './Inspector';
import { PromptModal } from './PromptModal';
import { ProjectSettingsModal } from './ProjectSettingsModal';
import { PLATFORM_ICONS } from './icons';
import {
  btnDanger,
  btnIcon,
  btnIconOutline,
  btnPrimary,
  ConfirmDialog,
  cx,
  Modal,
  plural,
  showToast,
} from './ui';

/** Подпись удалённой связи для тоста: «Связь «A → B» удалена». */
function removedLinkMessage(action: Extract<UndoAction, { kind: 'removeLink' }>): string {
  const project = useStore.getState().projects[action.projectId];
  if (!project) return 'Связь удалена';
  const name = (id: string) =>
    project.blocks.find((b) => b.id === id)?.title.trim() || 'Без названия';
  return `Связь «${name(action.link.from)} → ${name(action.link.to)}» удалена`;
}

export function Editor({ projectId }: { projectId: string }) {
  const project = useStore((s) => s.projects[projectId]);
  const featureMode = useStore((s) => s.featureMode);
  const setFeatureMode = useStore((s) => s.setFeatureMode);
  const applyFeature = useStore((s) => s.applyFeature);
  const closeProject = useStore((s) => s.closeProject);
  const saveFailed = useSaveStatus((s) => s.saveFailed);

  const [promptTarget, setPromptTarget] = useState<CompileTarget | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);

  // меню «…»: закрывается по клику мимо и по Escape
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const meta = PLATFORMS.find((p) => p.id === project.platform);
  const PI = PLATFORM_ICONS[project.platform];
  const newCount = project.blocks.filter((b) => b.isNew).length;
  // Undo-тост (аудит 03, P0): после удаления блока/связи показываем «Отменить» на ~6с.
  // Следим за ростом стека: undo() и очистка стека (открытие/закрытие проекта) тост не поднимают.
  const undoStackLength = useStore((s) => s.undoStack.length);
  const prevUndoLengthRef = useRef(undoStackLength);
  useEffect(() => {
    const prev = prevUndoLengthRef.current;
    prevUndoLengthRef.current = undoStackLength;
    if (undoStackLength <= prev) return;
    const action = useStore.getState().undoStack[undoStackLength - 1];
    if (!action || action.projectId !== projectId) return;
    showToast(
      action.kind === 'removeBlock'
        ? `Блок «${action.block.title.trim() || 'Без названия'}» удалён`
        : removedLinkMessage(action),
      {
        actionLabel: 'Отменить',
        onAction: () => {
          useStore.getState().undo();
        },
      },
    );
  }, [undoStackLength, projectId]);

  const exportJson = () => {
    exportProjectFile(project);
    showToast(`Файл «${project.name.trim() || 'project'}.json» скачан`);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-zinc-200 bg-white px-4 py-2.5">
        {/* стрелка текстом «←» заменена на иконку Phosphor в квадратной ghost-кнопке
            (аудит 02, P2 «кнопка-стрелка текстом»): масса глифа совпадает с остальными иконками */}
        <button type="button" onClick={closeProject} aria-label="К списку проектов" className={btnIcon}>
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-zinc-900">{project.name}</h1>
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <PI size={12} />
            <span>{meta?.label}</span>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={cx(
              'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition',
              featureMode
                ? 'border-amber-400 bg-amber-50 text-amber-700'
                : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50',
            )}
            onClick={() => setFeatureMode(!featureMode)}
          >
            {featureMode ? (
              <>
                <Lightning size={14} weight="fill" /> Режим новой функции
              </>
            ) : (
              <>
                <Plus size={14} /> Новая функция
              </>
            )}
          </button>
          {/* меню «…» вместо трёх отдельных иконочных кнопок: порядок пунктов —
              Как пользоваться → Скачать .json → Настройки проекта */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              className={btnIconOutline}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Ещё: подсказки, экспорт, настройки"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title="Ещё"
            >
              <DotsThree size={16} weight="bold" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1.5 w-52 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
              >
                <button
                  role="menuitem"
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900"
                  onClick={() => {
                    setMenuOpen(false);
                    setHelpOpen(true);
                  }}
                >
                  <Question size={15} /> Как пользоваться
                </button>
                <button
                  role="menuitem"
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900"
                  onClick={() => {
                    setMenuOpen(false);
                    exportJson();
                  }}
                >
                  <DownloadSimple size={15} /> Скачать .json
                </button>
                <button
                  role="menuitem"
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900"
                  onClick={() => {
                    setMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                >
                  <SlidersHorizontal size={15} /> Настройки проекта
                </button>
              </div>
            )}
          </div>
          <button type="button" className={btnPrimary} onClick={() => setPromptTarget('full')}>
            Сгенерировать промпт
          </button>
        </div>
      </header>

      {saveFailed && (
        <div
          role="alert"
          className="flex flex-col gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 sm:flex-row sm:items-center"
        >
          <span className="min-w-0 flex-1">
            Не получилось сохранить изменения — хранилище браузера переполнено. Скачай копию
            проекта и удали старые.
          </span>
          <button type="button" className={cx(btnDanger, 'whitespace-nowrap')} onClick={exportJson}>
            Скачать .json
          </button>
        </div>
      )}

      {featureMode && (
        <div className="flex flex-col gap-2 border-b border-amber-200 bg-feature-soft px-4 py-2 md:flex-row md:flex-wrap md:items-center md:gap-x-3 md:gap-y-2">
          {/* все три кнопки — control-sm (px-2.5 py-1.5); CTA на bg-feature (amber-700, 5.05:1),
              hover темнее (amber-800), а не светлее (аудит 02, P0) */}
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <button
              type="button"
              className="theme-feature-cta whitespace-nowrap rounded-lg bg-feature px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => setPromptTarget('change')}
            >
              Сгенерировать промпт изменения
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
              onClick={() => {
                if (newCount > 0) setApplyOpen(true);
                else applyFeature(projectId);
              }}
            >
              <Check size={14} weight="bold" /> Применить изменения
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <Canvas projectId={projectId} />
        <Inspector projectId={projectId} />
      </div>

      <ProjectSettingsModal
        projectId={projectId}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Как пользоваться" width="max-w-md">
        <ul className="space-y-2.5 text-sm leading-relaxed text-zinc-600">
          {HOWTO_STEPS.map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </Modal>
      <ConfirmDialog
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Применить новую функцию?"
        body={
          newCount > 0
            ? `Пометка «НОВОЕ» исчезнет с ${newCount} ${plural(newCount, 'блока', 'блоков', 'блоков')} — они станут частью существующей системы.`
            : 'Пометка «НОВОЕ» исчезнет, и новые блоки станут частью существующей системы.'
        }
        confirmLabel="Применить изменения"
        cancelLabel="Отмена"
        onConfirm={() => applyFeature(projectId)}
      />
      {promptTarget !== null && (
        <PromptModal target={promptTarget} onClose={() => setPromptTarget(null)} />
      )}
    </div>
  );
}

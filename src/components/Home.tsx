import {
  CircleNotch,
  CompassTool,
  DownloadSimple,
  FolderOpen,
  Gear,
  MagicWand,
  Package,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from '../store';
import { PLATFORMS, type PlatformPreset, type Project } from '../types';
import { makeDemoProject } from '../lib/demo';
import { draftFromIdea, improveIdea } from '../lib/llm';
import { exportProjectFile, normalizeProjectDetailed } from '../lib/io';
import { uid } from '../lib/id';
import { PLATFORM_ICONS } from './icons';
import {
  btnGhost,
  btnIconOutline,
  btnPrimary,
  btnSecondary,
  ConfirmDialog,
  cx,
  fieldLabel,
  inputCls,
  plural,
  showToast,
} from './ui';
import { AppSettingsModal } from './AppSettingsModal';
import { PlatformPicker } from './PlatformPicker';

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Home() {
  const projects = useStore((s) => s.projects);
  const llm = useStore((s) => s.llm);
  const createProject = useStore((s) => s.createProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const openProject = useStore((s) => s.openProject);
  const importProject = useStore((s) => s.importProject);

  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<PlatformPreset>('web');
  const [idea, setIdea] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [improvingIdea, setImprovingIdea] = useState(false);
  const [improveError, setImproveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // ошибка импорта живёт отдельно — рядом с кнопкой «Импортировать .json», а не в секции
  // «Новый проект» за пределами зоны внимания (аудит 03, P2)
  const [importError, setImportError] = useState<string | null>(null);
  // проект, ожидающий подтверждения удаления (window.confirm → ConfirmDialog, аудит 03, P0/P1)
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importErrorRef = useRef<HTMLDivElement | null>(null);
  const draftAbortRef = useRef<AbortController | null>(null);
  const improveAbortRef = useRef<AbortController | null>(null);
  const nameFieldId = useId();
  const ideaFieldId = useId();

  // Уход со страницы (открыли другой проект и т.п.) отменяет черновик: иначе ответ нейросети
  // создаст второй проект и «унесёт» пользователя из открытого (аудит 03, P2).
  useEffect(
    () => () => {
      draftAbortRef.current?.abort();
      improveAbortRef.current?.abort();
    },
    [],
  );

  const sorted = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt);

  async function handleImproveIdea() {
    if (improvingIdea || drafting || !idea.trim()) return;
    setImproveError(null);
    if (!llm.apiKey) {
      setImproveError('Сначала добавь ключ нейросети — кнопка «Настройки» в правом верхнем углу.');
      return;
    }
    const originalIdea = idea;
    const ctrl = new AbortController();
    improveAbortRef.current = ctrl;
    setImprovingIdea(true);
    try {
      const improved = await improveIdea(llm, originalIdea, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setIdea(improved);
      showToast('Описание улучшено', {
        actionLabel: 'Отменить',
        onAction: () => {
          setIdea((current) => (current === improved ? originalIdea : current));
        },
      });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setImproveError(
        e instanceof Error
          ? e.message
          : 'Не получилось улучшить описание. Проверь подключение и попробуй ещё раз.',
      );
    } finally {
      if (improveAbortRef.current === ctrl) improveAbortRef.current = null;
      setImprovingIdea(false);
    }
  }

  async function handleDraft() {
    setError(null);
    if (!idea.trim() || drafting) return;
    if (!llm.apiKey) {
      setError('Сначала добавь ключ нейросети — кнопка «Нейросеть» в правом верхнем углу.');
      return;
    }
    const platformMeta = PLATFORMS.find((p) => p.id === platform);
    if (!platformMeta) return;
    setDrafting(true);
    const ctrl = new AbortController();
    draftAbortRef.current = ctrl;
    try {
      const draft = await draftFromIdea(llm, idea, platformMeta, ctrl.signal);
      if (ctrl.signal.aborted) return; // отменено кнопкой «Отменить» или уходом со страницы
      // Собираем проект целиком и добавляем одним действием (аудит 04, F20):
      // иначе 1 + 2N + N_links записей в localStorage и столько же ререндеров.
      const now = Date.now();
      const blocks = draft.blocks.map((b, i) => ({
        id: uid(),
        type: b.type,
        title: b.title,
        description: b.description,
        position: {
          x: 80 + (i % 3) * 300,
          y: 80 + Math.floor(i / 3) * 230,
        },
      }));
      const idByIndex = blocks.map((b) => b.id);
      const project: Project = {
        id: uid(),
        name: name.trim() || 'Новый проект',
        goal: idea.trim(),
        platform,
        blocks,
        links: draft.links.flatMap((l) => {
          const from = idByIndex[l.from];
          const to = idByIndex[l.to];
          return from && to ? [{ id: uid(), from, to }] : [];
        }),
        createdAt: now,
        updatedAt: now,
      };
      const projectId = importProject(project);
      openProject(projectId);
    } catch (e) {
      if (ctrl.signal.aborted) return; // отмена — не ошибка
      setError(
        e instanceof Error
          ? e.message
          : 'Не получилось собрать черновик. Проверь ключ нейросети и подключение к интернету, затем попробуй ещё раз.',
      );
    } finally {
      if (draftAbortRef.current === ctrl) draftAbortRef.current = null;
      setDrafting(false);
    }
  }

  async function handleImportFile(file: File) {
    setImportError(null);
    try {
      const text = await file.text();
      const result = normalizeProjectDetailed(JSON.parse(text));
      if (!result) throw new Error('bad file');
      const id = importProject(result.project);
      // импорт не молчаливый: тост сообщает об успехе и о том, что было отброшено (аудит 03, P3)
      showToast(
        result.warnings.length > 0
          ? `Проект импортирован. ${result.warnings.join('. ')}`
          : 'Проект импортирован',
      );
      openProject(id);
    } catch {
      setImportError(
        'Не удалось прочитать файл проекта. Нужен .json, экспортированный из ArchCanvas.',
      );
      // ошибка появляется рядом с кнопкой импорта и сразу фокусируется (аудит 03, P2)
      requestAnimationFrame(() => importErrorRef.current?.focus());
    }
  }

  function handleExport(p: Project) {
    exportProjectFile(p);
    showToast(`Файл «${p.name.trim() || 'project'}.json» скачан`);
  }

  function handleDemo() {
    const id = importProject(makeDemoProject());
    openProject(id);
  }

  return (
    <div className="min-h-full">
      {/* шапка как в редакторе: логотип слева, настройки нейросети справа */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-2.5">
        <h1 className="flex items-center gap-2 text-base font-bold tracking-tight text-zinc-900">
          <CompassTool size={22} weight="duotone" className="text-primary" />
          ArchCanvas
        </h1>
        <button type="button" onClick={() => setSettingsOpen(true)} className={btnSecondary}>
          <Gear size={15} /> Настройки
        </button>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-8">
        {/* Создание проекта: ослабленная панель (p-5, без тени) — главный сценарий возвращающегося
            пользователя это список ниже (аудит 02, P3 «иерархия страниц»); радиус-роль поверхности */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">Новый проект</h2>
          <div className="mt-4 grid gap-4">
            <div>
              <label htmlFor={nameFieldId} className={fieldLabel}>
                Название
              </label>
              <input
                id={nameFieldId}
                className={inputCls}
                placeholder="Например: Трекер привычек"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="min-w-0">
              <div className={fieldLabel}>Что за программа?</div>
              <PlatformPicker value={platform} onChange={setPlatform} />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor={ideaFieldId} className={fieldLabel}>
                  Идея простыми словами{' '}
                  <span className="font-normal text-zinc-500">(необязательно)</span>
                </label>
                <button
                  type="button"
                  className={btnIconOutline}
                  onClick={() => void handleImproveIdea()}
                  disabled={!idea.trim() || !llm.apiKey || drafting || improvingIdea}
                  aria-label="Улучшить описание нейросетью"
                  title={
                    llm.apiKey
                      ? 'Улучшить описание нейросетью'
                      : 'Сначала добавь ключ нейросети в настройках'
                  }
                >
                  {improvingIdea ? (
                    <CircleNotch size={16} className="animate-spin" aria-hidden />
                  ) : (
                    <MagicWand size={16} aria-hidden />
                  )}
                </button>
              </div>
              <textarea
                id={ideaFieldId}
                className={cx(inputCls, 'min-h-20 resize-y')}
                placeholder="Например: хочу приложение, куда я скидываю пройденные уроки, а нейросеть читает их и раз в неделю присылает мне отчёт о прогрессе"
                value={idea}
                onChange={(e) => {
                  setIdea(e.target.value);
                  setImproveError(null);
                }}
                aria-busy={improvingIdea || undefined}
              />
              {improveError && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                  {improveError}
                </p>
              )}
              {improvingIdea && (
                <span role="status" className="sr-only">
                  Нейросеть улучшает описание…
                </span>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={drafting || improvingIdea || !idea.trim()}
                  onClick={handleDraft}
                >
                  {drafting ? (
                    <>
                      {/* живая обратная связь на долгий запрос (аудит 02, P2 «загрузочные состояния») */}
                      <CircleNotch size={15} className="animate-spin" /> Нейросеть думает…
                    </>
                  ) : (
                    <>
                      <Sparkle size={15} /> Собрать черновик нейросетью
                    </>
                  )}
                </button>
                {/* отмена LLM-запроса: AbortController уже в llm.ts (аудит 03, P1) */}
                {drafting && (
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() => draftAbortRef.current?.abort()}
                  >
                    Отменить
                  </button>
                )}
                {/* статус запроса для скринридера: текст внутри disabled-кнопки анонсируется
                  ненадёжно (аудит 03, P2) */}
                {drafting && (
                  <span role="status" className="sr-only">
                    Нейросеть думает…
                  </span>
                )}
                {/* во время драфта нельзя создать второй проект или уйти в импорт (аудит 03, P2) */}
                <button
                  type="button"
                  className={btnSecondary}
                  disabled={drafting || improvingIdea}
                  onClick={() => createProject(name, platform)}
                >
                  Создать пустой проект
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}
          </div>
        </section>

        {/* Список проектов */}
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-zinc-900">Мои проекты</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={btnGhost}
                onClick={handleDemo}
                disabled={drafting || improvingIdea}
              >
                <Package size={15} /> Посмотреть пример
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => fileRef.current?.click()}
                disabled={drafting || improvingIdea}
              >
                <FolderOpen size={15} /> Импортировать .json
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* ошибка импорта — прямо под заголовком «Мои проекты», у точки действия (аудит 03, P2) */}
          {importError && (
            <div
              ref={importErrorRef}
              tabIndex={-1}
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {importError}
            </div>
          )}

          {sorted.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center">
              <FolderOpen size={20} aria-hidden className="mx-auto text-zinc-400" />
              <p className="mt-2 text-sm text-zinc-600">
                Пока ни одного проекта. Создай первый выше или посмотри пример.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sorted.map((p: Project) => {
                const PI = PLATFORM_ICONS[p.platform];
                return (
                  <div
                    key={p.id}
                    // двусигнальный hover (фон + граница zinc-400 ≈ видимая) и link-аффорданс на
                    // названии (аудит 02, P3 «border-zinc-300 как единственный hover»); без тени
                    className="group flex min-w-0 items-center justify-between rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-400 hover:bg-zinc-50"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => openProject(p.id)}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                        {/* платформа — только в чипе семейства zinc, не «серая иконка для красоты»
                          (аудит 02, P2 «icon-tiles в мета-строках») */}
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
                          <PI size={13} />
                        </span>
                        <span className="theme-project-link truncate group-hover:text-blue-700">
                          {p.name}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs text-zinc-500">
                        {p.blocks.length} {plural(p.blocks.length, 'блок', 'блока', 'блоков')} ·
                        создан {formatDate(p.createdAt)} · изменён {formatDate(p.updatedAt)}
                      </div>
                    </button>
                    <div className="ml-2 flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        title="Экспорт .json"
                        aria-label="Экспортировать проект в .json"
                        className="inline-flex items-center justify-center rounded-lg px-2 py-1.5 text-sm text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700"
                        onClick={() => handleExport(p)}
                      >
                        <DownloadSimple size={14} />
                      </button>
                      <button
                        type="button"
                        title="Удалить проект"
                        aria-label={`Удалить проект «${p.name}»`}
                        className="inline-flex items-center justify-center rounded-lg px-2 py-1.5 text-sm text-zinc-500 transition hover:bg-red-50 hover:text-red-600"
                        onClick={() => setDeleting(p)}
                      >
                        <Trash size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* удаление проекта — стилизованный диалог с кнопками-последствиями
          вместо window.confirm (аудит 03, P0/P1) */}
        <ConfirmDialog
          open={deleting !== null}
          onClose={() => setDeleting(null)}
          title="Удалить проект?"
          body={
            deleting
              ? `Проект «${deleting.name}» и все его ${deleting.blocks.length} ${plural(
                  deleting.blocks.length,
                  'блок',
                  'блока',
                  'блоков',
                )} будут удалены без возможности вернуть.`
              : ''
          }
          confirmLabel="Удалить проект"
          cancelLabel="Оставить"
          danger
          onConfirm={() => {
            if (deleting) deleteProject(deleting.id);
          }}
        />

        <AppSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </div>
  );
}

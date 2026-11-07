import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  DEFAULT_LLM,
  type Block,
  type BlockType,
  type Link,
  type LlmSettings,
  type PlatformPreset,
  type Project,
} from './types';
import { uid } from './lib/id';
import { normalizeProject } from './lib/io';

/** Действие, которое можно отменить через undo(). */
export type UndoAction =
  | { kind: 'removeBlock'; projectId: string; block: Block; links: Link[] }
  | { kind: 'removeLink'; projectId: string; link: Link };

export type AppTheme = 'light' | 'dark' | 'system';

/** Схема того, что реально сохраняется в localStorage (partialize). */
interface PersistedState {
  projects: Record<string, Project>;
  llm: LlmSettings;
  theme: AppTheme;
  openProjectId: string | null;
}

/**
 * Версия схемы persist-данных. Правило на будущее (аудит 04, F5):
 * любое ломающее изменение формы сохраняемых данных = PERSIST_VERSION + 1
 * и ветка `if (version < N)` в migratePersisted.
 */
const PERSIST_VERSION = 2;

/** Максимальная глубина стека отмены. */
const UNDO_LIMIT = 50;

/**
 * Миграция persist-данных при несовпадении версий (zustand persist).
 * v0 → v1: сохранённые проекты прогоняются через normalizeProject — битые записи
 * чинятся или отбрасываются вместо белого экрана; llm достраивается дефолтами.
 * v1 → v2: добавляется тема, для старых данных по умолчанию используется светлая.
 */
export function migratePersisted(persisted: unknown, version: number): PersistedState {
  const raw = (typeof persisted === 'object' && persisted !== null ? persisted : {}) as {
    projects?: unknown;
    llm?: unknown;
    openProjectId?: unknown;
    theme?: unknown;
  };

  let projects: Record<string, Project> = {};
  if (typeof raw.projects === 'object' && raw.projects !== null) {
    if (version < 1) {
      for (const value of Object.values(raw.projects)) {
        const normalized = normalizeProject(value);
        if (normalized) projects[normalized.id] = normalized;
      }
    } else {
      projects = raw.projects as Record<string, Project>;
    }
  }

  const llm: LlmSettings =
    typeof raw.llm === 'object' && raw.llm !== null
      ? { ...DEFAULT_LLM, ...(raw.llm as Partial<LlmSettings>) }
      : DEFAULT_LLM;

  return {
    projects,
    llm,
    theme: raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : 'light',
    openProjectId: typeof raw.openProjectId === 'string' ? raw.openProjectId : null,
  };
}

interface AppState {
  projects: Record<string, Project>;
  llm: LlmSettings;
  theme: AppTheme;
  /** открытый проект (редактор) или null (домашний экран) */
  openProjectId: string | null;
  /** режим «добавляю фичу»: новые блоки помечаются isNew */
  featureMode: boolean;
  selectedBlockId: string | null;
  /** стек последних удалений для undo (не сохраняется в localStorage) */
  undoStack: UndoAction[];

  createProject: (name: string, platform: PlatformPreset, goal?: string) => string;
  deleteProject: (id: string) => void;
  updateProject: (
    id: string,
    patch: Partial<Pick<Project, 'name' | 'goal' | 'platform' | 'existingSystemNote'>>,
  ) => void;
  openProject: (id: string) => void;
  closeProject: () => void;
  setFeatureMode: (on: boolean) => void;
  selectBlock: (id: string | null) => void;

  addBlock: (projectId: string, type: BlockType, position: { x: number; y: number }) => string;
  updateBlock: (
    projectId: string,
    blockId: string,
    patch: Partial<Pick<Block, 'title' | 'description' | 'type' | 'isNew'>>,
  ) => void;
  removeBlock: (projectId: string, blockId: string) => void;
  moveBlock: (projectId: string, blockId: string, position: { x: number; y: number }) => void;
  addLink: (projectId: string, from: string, to: string) => string | null;
  removeLink: (projectId: string, linkId: string) => void;
  /** завершить фичу: все блоки становятся «существующими» */
  applyFeature: (projectId: string) => void;

  /**
   * Отменить последнее удаление блока/связи (аудит 03, P0 «undo»).
   * Возвращает применённое действие — удобно для тоста («Блок «X» восстановлен»);
   * null, если стек пуст. Интеграция тоста — этап 3: подписка на undoStack +
   * кнопка «Отменить» вызывает undo().
   */
  undo: () => UndoAction | null;

  setLlm: (patch: Partial<LlmSettings>) => void;
  setTheme: (theme: AppTheme) => void;
  importProject: (project: Project) => string;
}

const touch = (p: Project): Project => ({ ...p, updatedAt: Date.now() });

/**
 * Статус записи в localStorage, видимый интерфейсу (аудит 03, P1/P2):
 * persist по умолчанию молча теряет данные при переполнении квоты —
 * safeStorage ловит ошибку и поднимает флаг saveFailed, а интерфейс
 * показывает бейдж «Не удалось сохранить» (Editor, Home). Флаг снимается
 * при первой успешной записи.
 */
interface SaveStatusState {
  saveFailed: boolean;
  setSaveFailed: (failed: boolean) => void;
}

export const useSaveStatus = create<SaveStatusState>()((set) => ({
  saveFailed: false,
  setSaveFailed: (failed) => set({ saveFailed: failed }),
}));

/** persist-хранилище с обработкой ошибки записи: переполнение квоты больше не молчаливое. */
const safeStorage: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
      useSaveStatus.getState().setSaveFailed(false);
    } catch {
      useSaveStatus.getState().setSaveFailed(true);
    }
  },
  removeItem: (name) => localStorage.removeItem(name),
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      projects: {},
      llm: DEFAULT_LLM,
      theme: 'light',
      openProjectId: null,
      featureMode: false,
      selectedBlockId: null,
      undoStack: [],

      createProject: (name, platform, goal = '') => {
        const id = uid();
        const now = Date.now();
        set((s) => ({
          projects: {
            ...s.projects,
            [id]: {
              id,
              name: name.trim() || 'Новый проект',
              goal,
              platform,
              blocks: [],
              links: [],
              createdAt: now,
              updatedAt: now,
            },
          },
          openProjectId: id,
          selectedBlockId: null,
          featureMode: false,
          undoStack: [],
        }));
        return id;
      },

      deleteProject: (id) =>
        set((s) => {
          const projects = { ...s.projects };
          delete projects[id];
          const openProjectId = s.openProjectId === id ? null : s.openProjectId;
          // отменять удаление уже нечего — чистим undo-действия этого проекта
          return {
            projects,
            openProjectId,
            undoStack: s.undoStack.filter((a) => a.projectId !== id),
          };
        }),

      updateProject: (id, patch) =>
        set((s) => {
          const p = s.projects[id];
          if (!p) return s;
          return { projects: { ...s.projects, [id]: touch({ ...p, ...patch }) } };
        }),

      openProject: (id) =>
        set({ openProjectId: id, selectedBlockId: null, featureMode: false, undoStack: [] }),
      closeProject: () =>
        set({ openProjectId: null, selectedBlockId: null, featureMode: false, undoStack: [] }),
      setFeatureMode: (on) => set({ featureMode: on, selectedBlockId: null }),
      selectBlock: (id) => set({ selectedBlockId: id }),

      addBlock: (projectId, type, position) => {
        const id = uid();
        set((s) => {
          const p = s.projects[projectId];
          if (!p) return s;
          const block: Block = {
            id,
            type,
            title: '',
            description: '',
            position,
            ...(s.featureMode ? { isNew: true } : {}),
          };
          return {
            projects: { ...s.projects, [projectId]: touch({ ...p, blocks: [...p.blocks, block] }) },
            selectedBlockId: id,
          };
        });
        return id;
      },

      updateBlock: (projectId, blockId, patch) =>
        set((s) => {
          const p = s.projects[projectId];
          if (!p) return s;
          const blocks = p.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
          return { projects: { ...s.projects, [projectId]: touch({ ...p, blocks }) } };
        }),

      removeBlock: (projectId, blockId) => {
        const p = get().projects[projectId];
        const block = p?.blocks.find((b) => b.id === blockId);
        if (!p || !block) return;
        const removedLinks = p.links.filter((l) => l.from === blockId || l.to === blockId);
        const entry: UndoAction = { kind: 'removeBlock', projectId, block, links: removedLinks };
        set((s) => {
          const pp = s.projects[projectId];
          if (!pp) return s;
          const blocks = pp.blocks.filter((b) => b.id !== blockId);
          const links = pp.links.filter((l) => l.from !== blockId && l.to !== blockId);
          const selectedBlockId = s.selectedBlockId === blockId ? null : s.selectedBlockId;
          return {
            projects: { ...s.projects, [projectId]: touch({ ...pp, blocks, links }) },
            selectedBlockId,
            undoStack: [...s.undoStack, entry].slice(-UNDO_LIMIT),
          };
        });
      },

      moveBlock: (projectId, blockId, position) =>
        set((s) => {
          const p = s.projects[projectId];
          if (!p) return s;
          const blocks = p.blocks.map((b) => (b.id === blockId ? { ...b, position } : b));
          return { projects: { ...s.projects, [projectId]: touch({ ...p, blocks }) } };
        }),

      addLink: (projectId, from, to) => {
        if (from === to) return null;
        const p = get().projects[projectId];
        if (!p) return null;
        if (p.links.some((l) => l.from === from && l.to === to)) return null;
        const id = uid();
        set((s) => {
          const pp = s.projects[projectId];
          if (!pp) return s;
          return {
            projects: {
              ...s.projects,
              [projectId]: touch({ ...pp, links: [...pp.links, { id, from, to }] }),
            },
          };
        });
        return id;
      },

      removeLink: (projectId, linkId) => {
        const p = get().projects[projectId];
        const link = p?.links.find((l) => l.id === linkId);
        if (!p || !link) return;
        const entry: UndoAction = { kind: 'removeLink', projectId, link };
        set((s) => {
          const pp = s.projects[projectId];
          if (!pp) return s;
          return {
            projects: {
              ...s.projects,
              [projectId]: touch({ ...pp, links: pp.links.filter((l) => l.id !== linkId) }),
            },
            undoStack: [...s.undoStack, entry].slice(-UNDO_LIMIT),
          };
        });
      },

      applyFeature: (projectId) =>
        set((s) => {
          const p = s.projects[projectId];
          if (!p) return s;
          const blocks = p.blocks.map((b) => (b.isNew ? { ...b, isNew: false } : b));
          return {
            projects: { ...s.projects, [projectId]: touch({ ...p, blocks }) },
            featureMode: false,
          };
        }),

      undo: () => {
        const stack = get().undoStack;
        const entry = stack[stack.length - 1];
        if (!entry) return null;
        set((s) => {
          const rest = s.undoStack.slice(0, -1);
          const p = s.projects[entry.projectId];
          if (!p) return { undoStack: rest };
          if (entry.kind === 'removeBlock') {
            return {
              projects: {
                ...s.projects,
                [entry.projectId]: touch({
                  ...p,
                  blocks: [...p.blocks, entry.block],
                  links: [...p.links, ...entry.links],
                }),
              },
              selectedBlockId: entry.block.id,
              undoStack: rest,
            };
          }
          return {
            projects: {
              ...s.projects,
              [entry.projectId]: touch({ ...p, links: [...p.links, entry.link] }),
            },
            undoStack: rest,
          };
        });
        return entry;
      },

      setLlm: (patch) => set((s) => ({ llm: { ...s.llm, ...patch } })),
      setTheme: (theme) => set({ theme }),

      importProject: (project) => {
        const id = project.id && !get().projects[project.id] ? project.id : uid();
        const now = Date.now();
        set((s) => ({
          projects: { ...s.projects, [id]: { ...project, id, updatedAt: now } },
        }));
        return id;
      },
    }),
    {
      name: 'archcanvas-v1',
      version: PERSIST_VERSION,
      migrate: migratePersisted,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s): PersistedState => ({
        projects: s.projects,
        llm: s.llm,
        theme: s.theme,
        openProjectId: s.openProjectId,
      }),
    },
  ),
);

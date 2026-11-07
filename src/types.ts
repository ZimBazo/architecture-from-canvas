// Модель данных ArchCanvas.
// Проект = холст из функциональных блоков (простой язык, без технических терминов).
//
// Глоссарий (аудит 01, единый термин на всю сущность):
// - «нейросеть» — термин для LLM-сервиса (не «ИИ», «модель», «AI»);
// - «новая функция» — то, что дорисовывается к готовому проекту в режиме новой
//   функции (не «фича»); пометка на холсте — «НОВОЕ», в промпте — «изменение»;
// - «промпт изменения» — результат компиляции в этом режиме (заголовок окна);
// - «проект» — сущность главного экрана (кнопки: «Создать пустой проект»);
//   «холст» — рабочая область редактора.

export type BlockType = 'screen' | 'storage' | 'agent' | 'source' | 'action' | 'note';

export interface BlockTypeMeta {
  type: BlockType;
  label: string;
  hint: string;
  /** хвостовые классы tailwind — статические строки, чтобы JIT их подобрал */
  chip: string;
  border: string;
  headerBg: string;
  /** hex того же цвета (уровень 400) для MiniMap холста — единый источник с классами выше */
  minimap: string;
}

/**
 * Единственный источник цветов блоков (аудит 02, «Палитра блоков»):
 * раньше палитра дублировалась в types.ts (классы) и Canvas.tsx (NODE_COLORS, hex).
 * Границы — уровень 400, чтобы контраст границы с белым был ≥3:1 (WCAG 1.4.11);
 * source переведён с cyan на teal, чтобы не сливался с blue («Экран»).
 */
export const BLOCK_TYPES: Record<BlockType, BlockTypeMeta> = {
  screen: {
    type: 'screen',
    label: 'Экран',
    hint: 'Где пользователь что-то видит или делает',
    chip: 'bg-blue-100 text-blue-700',
    border: 'border-blue-400',
    headerBg: 'bg-blue-50',
    minimap: '#60a5fa',
  },
  storage: {
    type: 'storage',
    label: 'Хранилище',
    hint: 'Что программа запоминает и хранит',
    chip: 'bg-amber-100 text-amber-700',
    border: 'border-amber-400',
    headerBg: 'bg-amber-50',
    minimap: '#fbbf24',
  },
  agent: {
    type: 'agent',
    label: 'ИИ-агент',
    hint: 'Что нейросеть делает сама, без человека',
    chip: 'bg-violet-100 text-violet-700',
    border: 'border-violet-400',
    headerBg: 'bg-violet-50',
    minimap: '#a78bfa',
  },
  source: {
    type: 'source',
    label: 'Источник',
    hint: 'Как данные попадают в программу',
    chip: 'bg-teal-100 text-teal-700',
    border: 'border-teal-400',
    headerBg: 'bg-teal-50',
    minimap: '#2dd4bf',
  },
  action: {
    type: 'action',
    label: 'Внешнее действие',
    hint: 'Куда и как результат уходит наружу',
    chip: 'bg-emerald-100 text-emerald-700',
    border: 'border-emerald-400',
    headerBg: 'bg-emerald-50',
    minimap: '#34d399',
  },
  note: {
    type: 'note',
    label: 'Заметка',
    hint: 'Любое уточнение простым языком',
    chip: 'bg-zinc-100 text-zinc-600',
    border: 'border-zinc-400',
    headerBg: 'bg-zinc-50',
    minimap: '#a1a1aa',
  },
};

/** порядок групп блоков в промпте и палитре */
export const BLOCK_TYPE_ORDER: BlockType[] = [
  'source',
  'storage',
  'agent',
  'screen',
  'action',
  'note',
];

export type PlatformPreset = 'web' | 'telegram' | 'mobile' | 'desktop' | 'any';

export interface PlatformMeta {
  id: PlatformPreset;
  label: string;
  /** как это описано в промпте */
  promptHint: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: 'web',
    label: 'Веб-приложение',
    promptHint: 'веб-приложение, открывается в браузере',
  },
  {
    id: 'telegram',
    label: 'Telegram-бот',
    promptHint: 'бот в Telegram',
  },
  {
    id: 'mobile',
    label: 'Мобильное приложение',
    promptHint: 'мобильное приложение',
  },
  {
    id: 'desktop',
    label: 'Программа для компьютера',
    promptHint: 'программа, работающая на компьютере',
  },
  {
    id: 'any',
    label: 'Пусть нейросеть решит',
    promptHint: 'тип продукта не задан — выбери сам наиболее подходящий под задачу',
  },
];

export interface Block {
  id: string;
  type: BlockType;
  title: string;
  description: string;
  /** режим новой функции: блок добавлен как новое/изменение */
  isNew?: boolean;
  position: { x: number; y: number };
}

export interface Link {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface Project {
  id: string;
  name: string;
  /** идея/цель простым языком — попадает в промпт */
  goal: string;
  platform: PlatformPreset;
  /** описание уже существующей системы (для проектов, начатых вне инструмента) */
  existingSystemNote?: string;
  blocks: Block[];
  links: Link[];
  createdAt: number;
  updatedAt: number;
}

export interface LlmSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const DEFAULT_LLM: LlmSettings = {
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: 'openai/gpt-4o-mini',
};

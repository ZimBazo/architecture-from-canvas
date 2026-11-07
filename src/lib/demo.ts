import type { Block, Project } from '../types';
import { uid } from './id';

interface DemoBlock {
  type: Block['type'];
  title: string;
  description: string;
}

interface DemoLink {
  from: number; // индекс в demoBlocks
  to: number;
}

const demoBlocks: DemoBlock[] = [
  {
    type: 'source',
    title: 'Загрузка уроков',
    description:
      'Пользователь загружает свои пройденные уроки: вставляет текст или прикладывает файл',
  },
  {
    type: 'storage',
    title: 'Хранилище уроков',
    description: 'Все загруженные уроки пользователя хранятся в одном месте и не теряются',
  },
  {
    type: 'agent',
    title: 'ИИ-аналитик',
    description:
      'Нейросеть читает все уроки пользователя и составляет отчёт: что пройдено, что усвоено хорошо, что стоит повторить',
  },
  {
    type: 'action',
    title: 'Отправка отчёта',
    description: 'Готовый отчёт отправляется пользователю, куда он указал',
  },
  {
    type: 'screen',
    title: 'Список уроков',
    description: 'Пользователь видит все свои уроки и может загружать новые',
  },
  {
    type: 'screen',
    title: 'Просмотр отчётов',
    description: 'Пользователь смотрит сделанные отчёты за разные периоды',
  },
];

const demoLinks: DemoLink[] = [
  { from: 0, to: 1 },
  { from: 4, to: 1 },
  { from: 1, to: 2 },
  { from: 2, to: 3 },
  { from: 2, to: 5 },
];

/** Раскладка демо-холста: два ряда. */
function demoPosition(i: number): { x: number; y: number } {
  const row = i < 3 ? 0 : 1;
  const col = i % 3;
  return { x: 80 + col * 300, y: 80 + row * 220 };
}

export function makeDemoProject(): Project {
  const now = Date.now();
  const blocks: Block[] = demoBlocks.map((b, i) => ({
    id: uid(),
    type: b.type,
    title: b.title,
    description: b.description,
    position: demoPosition(i),
  }));
  const links = demoLinks.map((l) => ({
    id: uid(),
    from: blocks[l.from].id,
    to: blocks[l.to].id,
  }));
  return {
    id: uid(),
    name: 'Уроки и ИИ-отчёт',
    goal: 'Программа, которая собирает пройденные пользователем уроки, а нейросеть читает их и делает понятный отчёт о прогрессе.',
    platform: 'web',
    blocks,
    links,
    createdAt: now,
    updatedAt: now,
  };
}

import {
  BLOCK_TYPES,
  BLOCK_TYPE_ORDER,
  PLATFORMS,
  type Block,
  type BlockType,
  type Project,
} from '../types';

export type CompileTarget = 'full' | 'change';

const titleOf = (b: Block): string => b.title.trim() || 'Без названия';

function blockLine(b: Block): string {
  const desc = b.description.trim();
  return desc ? `- **${titleOf(b)}** — ${desc}` : `- **${titleOf(b)}**`;
}

/** Названия групп в промпте для нескольких блоков одного типа. */
const GROUP_PLURAL: Record<BlockType, string> = {
  source: 'Источники',
  storage: 'Хранилища',
  agent: 'ИИ-агенты',
  screen: 'Экраны',
  action: 'Внешние действия',
  note: 'Заметки',
};

/** Секции «Что умеет программа», сгруппированные по типам блоков (пустые группы пропускаются). */
function groupedSections(blocks: Block[]): string {
  const parts: string[] = [];
  for (const type of BLOCK_TYPE_ORDER) {
    const group = blocks.filter((b) => b.type === type);
    if (group.length === 0) continue;
    const meta = BLOCK_TYPES[type];
    const label = group.length === 1 ? meta.label : GROUP_PLURAL[type];
    parts.push(`### ${label}\n\n${group.map(blockLine).join('\n')}`);
  }
  return parts.join('\n\n');
}

function platformHint(project: Project): string {
  return PLATFORMS.find((p) => p.id === project.platform)?.promptHint ?? '';
}

function linkLines(project: Project, links: Project['links']): string[] {
  const byId = new Map(project.blocks.map((b) => [b.id, b]));
  const lines: string[] = [];
  for (const l of links) {
    const a = byId.get(l.from);
    const b = byId.get(l.to);
    if (!a || !b) continue;
    const label = l.label?.trim();
    lines.push(`- **${titleOf(a)}** → **${titleOf(b)}**${label ? ` — ${label}` : ''}`);
  }
  return lines;
}

const RULES_FULL = `1. Сам выбери подходящие технологии и стек под задачу. Не усложняй: это должен быть минимально достаточный набор, который легко запустить.
2. Сначала покажи краткий план (что будешь делать и из чего состоит проект), затем реализуй.
3. Если что-то в описании неоднозначно — сначала задай уточняющие вопросы, и только потом пиши код.
4. Сделай так, чтобы программу можно было запустить локально по инструкции из README, без дополнительных ручных шагов.`;

const RULES_CHANGE = `1. Не ломай существующее поведение: меняй только то, что описано в разделе «Что добавляем или меняем».
2. Если изменение невозможно без правки существующей части — сначала кратко опиши, что именно и зачем правишь, затем делай.
3. Сначала покажи краткий план изменения, затем реализуй.
4. Если что-то неоднозначно — задай уточняющие вопросы до начала работы.`;

const READY_FULL = `## Что считается готовностью

- [ ] Всё, что описано выше, реализовано и работает.
- [ ] Программа запускается локально по инструкции из README без ошибок.
- [ ] Ничего из описанного не «забыто» — если ты решил, что что-то не нужно, объясни почему.`;

function readyForChange(added: Block[]): string {
  const lines = added.map((b) => {
    const meta = BLOCK_TYPES[b.type];
    return `- [ ] «${titleOf(b)}» (${meta.label}): ${b.description.trim() || 'реализовано как описано'}`;
  });
  return [
    '## Что считается готовностью',
    '',
    ...lines,
    '- [ ] Существующая функциональность работает как раньше (ничего не сломано).',
  ].join('\n');
}

/** Главная функция: холст проекта → детальный промпт для нейросети. */
export function compilePrompt(project: Project, target: CompileTarget = 'full'): string {
  const parts: string[] = [];

  if (target === 'full') {
    parts.push(`# Задача: ${project.name.trim() || 'Новый проект'}`);
    parts.push(
      `## Роль\n\nТы опытный разработчик полного цикла. Твоя задача — реализовать проект, описанный ниже: от каркаса до работающего результата.`,
    );

    const overview: string[] = [];
    if (project.goal.trim()) overview.push(project.goal.trim());
    const ph = platformHint(project);
    if (ph) overview.push(`Формат продукта: ${ph}.`);
    if (overview.length > 0) parts.push(`## Обзор проекта\n\n${overview.join('\n\n')}`);

    if (project.blocks.length > 0) {
      parts.push(`## Что делает программа\n\n${groupedSections(project.blocks)}`);
      const links = linkLines(project, project.links);
      if (links.length > 0) {
        parts.push(
          `## Как всё связано\n\nСтрелки означают поток: из первого блока данные или действия идут во второй блок.\n\n${links.join('\n')}`,
        );
      }
    } else {
      parts.push(
        '## Что делает программа\n\n_(пустой холст — уточни у автора проекта, что он хочет)_',
      );
    }

    parts.push(`## Как работать\n\n${RULES_FULL}`);
    parts.push(READY_FULL);
    return parts.join('\n\n');
  }

  // ---- target === 'change' ----
  const added = project.blocks.filter((b) => b.isNew);
  const existing = project.blocks.filter((b) => !b.isNew);

  parts.push(`# Изменение: ${project.name.trim() || 'Новый проект'}`);
  parts.push(
    '## Роль\n\nТы опытный разработчик полного цикла. Работаешь с существующей системой: в неё нужно аккуратно добавить изменения, описанные ниже.',
  );

  const existingParts: string[] = [];
  if (project.existingSystemNote?.trim()) existingParts.push(project.existingSystemNote.trim());
  if (existing.length > 0) {
    existingParts.push(`Кратко о том, что система уже умеет:\n\n${groupedSections(existing)}`);
  }
  parts.push(
    existingParts.length > 0
      ? `## Существующая система\n\n${existingParts.join('\n\n')}`
      : '## Существующая система\n\n_(описание не заполнено — уточни у автора проекта, как устроена система сейчас)_',
  );

  if (added.length > 0) {
    parts.push(`## Что добавляем или меняем\n\n${groupedSections(added)}`);
    const addedIds = new Set(added.map((b) => b.id));
    const relevantLinks = project.links.filter((l) => addedIds.has(l.from) || addedIds.has(l.to));
    const links = linkLines(project, relevantLinks);
    if (links.length > 0) {
      parts.push(`## Как это связано с системой\n\n${links.join('\n')}`);
    }
    parts.push(readyForChange(added));
  } else {
    parts.push(
      '## Что добавляем или меняем\n\n_(блоки с пометкой «Новое» не найдены: новых требований в описании нет. Уточни у автора проекта, что именно нужно изменить.)_',
    );
    parts.push(READY_FULL);
  }

  parts.push(`## Как работать\n\n${RULES_CHANGE}`);
  return parts.join('\n\n');
}

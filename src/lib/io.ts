import {
  BLOCK_TYPES,
  PLATFORMS,
  type Block,
  type BlockType,
  type PlatformPreset,
  type Project,
} from '../types';
import { uid } from './id';

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // откладываем отзыв ссылки: синхронный revoke обрывает загрузку в Safari (аудит 03, P3)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportProjectFile(project: Project): void {
  const safe =
    project.name
      .trim()
      .replace(/[^\wа-яёА-ЯЁ\s-]+/gi, '')
      .trim() || 'project';
  downloadText(`${safe}.json`, JSON.stringify(project, null, 2));
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export interface NormalizeResult {
  project: Project;
  /** что отброшено при валидации — показывается после импорта тостом (аудит 03, P3) */
  warnings: string[];
}

/** Аккуратно приводит присланные извне данные к форме Project и объясняет, что отброшено. */
export function normalizeProjectDetailed(raw: unknown): NormalizeResult | null {
  if (!isObj(raw) || Array.isArray(raw)) return null;

  const warnings: string[] = [];

  const blocksRaw = Array.isArray(raw.blocks) ? raw.blocks : [];
  const blocks: Block[] = [];
  const seenIds = new Set<string>();
  let duplicateBlocks = 0;
  for (const b of blocksRaw) {
    if (!isObj(b) || typeof b.id !== 'string' || b.id.length === 0) continue;
    // дедупликация id (аудит 04, F2): файл с повторами иначе даст дубли ключей нод React Flow
    if (seenIds.has(b.id)) {
      duplicateBlocks += 1;
      continue;
    }
    seenIds.add(b.id);
    const type: BlockType =
      typeof b.type === 'string' && b.type in BLOCK_TYPES ? (b.type as BlockType) : 'note';
    const pos = isObj(b.position)
      ? { x: Number(b.position.x) || 0, y: Number(b.position.y) || 0 }
      : { x: 0, y: 0 };
    blocks.push({
      id: b.id,
      type,
      title: typeof b.title === 'string' ? b.title : '',
      description: typeof b.description === 'string' ? b.description : '',
      ...(b.isNew === true ? { isNew: true } : {}),
      position: pos,
    });
  }
  if (duplicateBlocks > 0) {
    warnings.push(`Пропущено блоков-дубликатов: ${duplicateBlocks}`);
  }

  const ids = new Set(blocks.map((b) => b.id));
  const linksRaw = Array.isArray(raw.links) ? raw.links : [];
  let droppedLinks = 0;
  const links = linksRaw.flatMap((l) => {
    if (
      !isObj(l) ||
      typeof l.id !== 'string' ||
      typeof l.from !== 'string' ||
      typeof l.to !== 'string' ||
      !ids.has(l.from) ||
      !ids.has(l.to) ||
      l.from === l.to
    ) {
      // считаем только связи, которые выглядели как связи, но не прошли проверку
      if (isObj(l) && typeof l.id === 'string') droppedLinks += 1;
      return [];
    }
    // label — часть модели и попадает в промпт: экспорт→импорт не должен его терять (аудит 04, F1)
    return [
      {
        id: l.id,
        from: l.from,
        to: l.to,
        ...(typeof l.label === 'string' && l.label.trim() ? { label: l.label } : {}),
      },
    ];
  });
  if (droppedLinks > 0) {
    warnings.push(`Пропущено связей: ${droppedLinks} (указывают на отброшенные блоки)`);
  }

  const platform: PlatformPreset =
    typeof raw.platform === 'string' && PLATFORMS.some((p) => p.id === raw.platform)
      ? (raw.platform as PlatformPreset)
      : 'any';

  return {
    project: {
      id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : uid(),
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Импортированный проект',
      goal: typeof raw.goal === 'string' ? raw.goal : '',
      platform,
      ...(typeof raw.existingSystemNote === 'string' && raw.existingSystemNote
        ? { existingSystemNote: raw.existingSystemNote }
        : {}),
      blocks,
      links,
      createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    },
    warnings,
  };
}

/** Короткая обёртка без предупреждений — для миграции persist и тестов. */
export function normalizeProject(raw: unknown): Project | null {
  return normalizeProjectDetailed(raw)?.project ?? null;
}

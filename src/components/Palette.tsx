import { BLOCK_TYPES, BLOCK_TYPE_ORDER, type BlockType } from '../types';
import { BLOCK_ICONS } from './icons';
import { cx } from './ui';

/**
 * Кнопки-блоки — общий список: боковая палитра на десктопе и оверлей на узких
 * экранах показывают один и тот же набор.
 */
export function PaletteList({ onAdd }: { onAdd: (type: BlockType) => void }) {
  return (
    <div className="space-y-1.5">
      {BLOCK_TYPE_ORDER.map((type) => {
        const meta = BLOCK_TYPES[type];
        const I = BLOCK_ICONS[type];
        return (
          <button
            key={type}
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/archcanvas-block', type);
              e.dataTransfer.effectAllowed = 'move';
              // The browser's native drag image keeps the source-card grab point. Hide it
              // so the canvas can display one custom preview with a stable center anchor.
              const blankImage = document.createElement('canvas');
              blankImage.width = 1;
              blankImage.height = 1;
              e.dataTransfer.setDragImage(blankImage, 0, 0);
            }}
            onClick={() => onAdd(type)}
            className="flex w-full cursor-grab items-center gap-2.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-left transition hover:border-zinc-400 hover:bg-zinc-50 active:cursor-grabbing"
          >
            <span
              className={cx(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                meta.chip,
              )}
            >
              <I size={15} weight="bold" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-zinc-800">{meta.label}</span>
              <span className="block truncate text-xs text-zinc-600">{meta.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Левая палитра: 6 типов блоков, drag-and-drop на холст или клик.
 * На узких экранах (<md) скрыта — вместо неё кнопка «Блок» над холстом
 * открывает оверлей с тем же списком (аудит 03, P1: адаптив).
 */
export function Palette({ onAdd }: { onAdd: (type: BlockType) => void }) {
  return (
    <aside
      aria-label="Палитра блоков"
      className="hidden w-52 shrink-0 flex-col border-r border-zinc-200 bg-white md:flex"
    >
      <div className="border-b border-zinc-100 px-4 py-3">
        <h2 className="text-sm font-bold text-zinc-900">Блоки</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <PaletteList onAdd={onAdd} />
      </div>
    </aside>
  );
}

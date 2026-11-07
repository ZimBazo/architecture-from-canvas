import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import { BLOCK_TYPES, type Block } from '../types';
import { BLOCK_ICONS } from './icons';
import { cx } from './ui';

export type BlockFlowNode = Node<{ block: Block }, 'block'>;

// memo обязателен для кастомных нод React Flow (аудит 04, F9): вместе с точечной
// синхронизацией в Canvas.tsx при наборе текста в инспекторе ререндерится ровно одна нода
export const BlockNode = memo(function BlockNode({ data, selected }: NodeProps<BlockFlowNode>) {
  const block = data.block;
  const meta = BLOCK_TYPES[block.type];
  const I = BLOCK_ICONS[block.type];

  return (
    <div
      className={cx(
        // лёгкая анимация появления: блок возникает в точке клика/дропа заметно, но без
        // пестроты (аудит 03, P2 — обратная связь на добавление; отключается reduced-motion)
        // w-64 = 256px, кратно 8 (аудит 02, P1 «нода w-60»); overflow-hidden обрезает шапку
        // по радиусу — хак rounded-t-[10px] больше не нужен
        'animate-node-in w-64 overflow-hidden rounded-xl border-2 bg-white shadow-node transition',
        // выделение ноды — «чернильный» акцент, а не индиго: индиго на холсте остаётся только
        // у выбранного ребра (аудит 02, P1 «выделение ноды»); ring zinc-800/15 читается на любом
        // цветном бордере, в отличие от ring-indigo-100 ≈ 1.3:1
        selected ? 'theme-node-selected-ring border-zinc-800 ring-2 ring-zinc-800/15' : meta.border,
      )}
    >
      <Handle type="target" position={Position.Top} />
      <div
        className={cx(
          'flex items-center gap-1.5 border-b px-3 py-1.5',
          meta.headerBg,
          selected ? 'border-zinc-200' : meta.border,
        )}
      >
        <span
          className={cx(
            // 11px — санкционированный минимум шкалы для чипов нод (аудит 02, типографика);
            // без tracking-wide — кириллица и так широкая
            'flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase',
            meta.chip,
          )}
        >
          <I size={12} weight="bold" />
          {meta.label}
        </span>
        {block.isNew && (
          // мягкий статусный бейдж: red-700 на red-100 = 5.26:1 (AA); uppercase — статус,
          // 10px/700 — санкционированный минимум для бейджа (аудит 02, P0 «НОВОЕ»)
          <span className="ml-auto shrink-0 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
            НОВОЕ
          </span>
        )}
      </div>
      <div className="px-3 py-2">
        {/* «карточка = превью»: длинное название обрезается с подсказкой, полный текст — в инспекторе */}
        <div
          title={block.title}
          className="line-clamp-3 text-sm font-bold leading-snug text-zinc-800"
        >
          {block.title.trim() || 'Без названия'}
        </div>
        {block.description.trim() && (
          <p className="mt-1 line-clamp-4 text-xs leading-snug text-zinc-600">
            {block.description}
          </p>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
});

import { ArrowLeft, ArrowRight, CaretDown, Check, Info, Trash, X } from '@phosphor-icons/react';
import { useId } from 'react';
import { useStore } from '../store';
import { BLOCK_TYPES, BLOCK_TYPE_ORDER, type BlockType } from '../types';
import { BLOCK_ICONS } from './icons';
import { btnDanger, cx, fieldLabel, inputCls } from './ui';

/** Шпаргалка «Как пользоваться» — содержимое модалки в хедере редактора. */
export const HOWTO_STEPS = [
  'Нажми на карточку на холсте — здесь появятся её поля.',
  'Опиши каждый блок парой простых предложений: всё написанное попадёт в промпт.',
  'Соедини блоки стрелкой: потяни за точку снизу одной карточки к другой — или кликни обе точки подряд. Стрелка означает «отсюда данные или действия идут туда».',
  'Удалить карточку или стрелку: выдели и нажми Delete (или Backspace).',
  'Когда холст собран — жми «Сгенерировать промпт» сверху.',
];

export function Inspector({ projectId }: { projectId: string }) {
  const selectedBlockId = useStore((s) => s.selectedBlockId);
  const project = useStore((s) => s.projects[projectId]);
  const updateBlock = useStore((s) => s.updateBlock);
  const removeBlock = useStore((s) => s.removeBlock);
  const removeLink = useStore((s) => s.removeLink);
  const selectBlock = useStore((s) => s.selectBlock);

  const typeFieldId = useId();
  const titleFieldId = useId();
  const descriptionFieldId = useId();


  const block = project?.blocks.find((b) => b.id === selectedBlockId);

  // без выбранного блока панель не нужна: подсказки живут в модалке «Как пользоваться» (хедер)
  if (!block || !project) return null;

  const meta = BLOCK_TYPES[block.type];
  const I = BLOCK_ICONS[block.type];
  const blocksById = new Map(project.blocks.map((b) => [b.id, b]));
  const blockLinks = project.links.filter((l) => l.from === block.id || l.to === block.id);

  return (
    <aside
      aria-label="Панель блока"
      className={cx(
        'animate-sheet-in fixed inset-x-0 bottom-0 z-40 flex max-h-[62vh] flex-col overflow-y-auto rounded-t-xl border-t border-zinc-200 bg-white p-4 shadow-overlay',
        'md:static md:z-auto md:max-h-none md:w-72 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:shadow-none',
      )}
    >
      {/* мобильная панель закрывается крестом (на десктопе инспектор постоянный,
          а строка целиком скрыта — иначе она занимает высоту и даёт отступ сверху) */}
      <div className="flex items-center justify-end md:hidden">
        <button
          type="button"
          onClick={() => selectBlock(null)}
          aria-label="Закрыть панель блока"
          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700 md:hidden"
        >
          <X size={14} weight="bold" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:mt-0">
        <div>
          <label htmlFor={typeFieldId} className={fieldLabel}>
            Тип блока
          </label>
          {/* селектор в стиле бейджа типа: цвета типа на обёртке — иконка и стрелка
              наследуют текстовый цвет (currentColor), сам select прозрачный */}
          <div className={cx('relative rounded-lg transition hover:brightness-95', meta.chip)}>
            <span
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            >
              <I size={14} weight="bold" />
            </span>
            <select
              id={typeFieldId}
              value={block.type}
              onChange={(e) =>
                updateBlock(projectId, block.id, { type: e.target.value as BlockType })
              }
              className="w-full cursor-pointer appearance-none rounded-lg bg-transparent py-2 pl-9 pr-9 text-[11px] font-semibold uppercase tracking-wide outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {BLOCK_TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {BLOCK_TYPES[t].label}
                </option>
              ))}
            </select>
            <CaretDown
              aria-hidden
              size={13}
              weight="bold"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            />
          </div>
        </div>

        <div>
          <label htmlFor={titleFieldId} className={fieldLabel}>
            Название
          </label>
          <input
            id={titleFieldId}
            className={inputCls}
            value={block.title}
            placeholder="Например: Список уроков"
            onChange={(e) => updateBlock(projectId, block.id, { title: e.target.value })}
          />
        </div>

        <div>
          <label htmlFor={descriptionFieldId} className={fieldLabel}>
            Описание
          </label>
          <textarea
            id={descriptionFieldId}
            className={cx(inputCls, 'min-h-28 resize-y')}
            value={block.description}
            placeholder="Что здесь происходит?"
            onChange={(e) => updateBlock(projectId, block.id, { description: e.target.value })}
          />
        </div>

        {blockLinks.length > 0 && (
          <div>
            <div className={fieldLabel}>Связи блока</div>
            {/* каждая связь — отдельная «чип-строка» с рамкой: стрелка направления,
                имя блока и кнопка удаления справа */}
            <ul className="grid gap-1.5">
              {blockLinks.map((l) => {
                const otherId = l.from === block.id ? l.to : l.from;
                const other = blocksById.get(otherId);
                const otherName = other?.title.trim() || 'Без названия';
                const outgoing = l.from === block.id;
                const ArrowIcon = outgoing ? ArrowRight : ArrowLeft;
                return (
                  <li
                    key={l.id}
                    className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white py-1.5 pl-2.5 pr-1"
                  >
                    <ArrowIcon
                      aria-hidden
                      size={13}
                      weight="bold"
                      className={outgoing ? 'shrink-0 text-primary' : 'shrink-0 text-zinc-400'}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-zinc-800">{otherName}</span>
                    <button
                      type="button"
                      className="shrink-0 rounded-md p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-700"
                      aria-label={`Убрать связь с блоком «${otherName}»`}
                      onClick={() => removeLink(projectId, l.id)}
                    >
                      <X size={12} weight="bold" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* кастомный чекбокс вместо нативного accent-color (аудит 02, P2): sr-only input +
            стилизованный квадрат с галочкой; видимый фокус через peer-focus-visible */}
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 transition hover:border-zinc-400">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={block.isNew ?? false}
            onChange={(e) => updateBlock(projectId, block.id, { isNew: e.target.checked })}
          />
          <span
            aria-hidden
            className="theme-checkbox flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-500 bg-white peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
          >
            {block.isNew && <Check size={11} weight="bold" className="text-white" />}
          </span>
          <span className="text-xs leading-snug text-zinc-600">
            <b className="text-zinc-800">Новое / изменение</b>
          </span>
          {/* подсказка вынесена в hover-tooltip (иконка — group/info): видна при наведении
              и при фокусе с клавиатуры; клик по ⓘ не должен переключать сам чекбокс.
              ml-auto — прижата к правому краю, self-center — по центру высоты строки */}
          <span
            className="group/info relative ml-auto inline-flex cursor-help self-center text-zinc-400 transition hover:text-zinc-600"
            tabIndex={0}
            role="note"
            aria-label="Этот блок нужно добавить, а не то, что уже существует"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <Info size={12} weight="bold" />
            <span
              aria-hidden
              className="pointer-events-none absolute right-0 top-full z-20 mt-1.5 hidden w-48 rounded-lg bg-zinc-900 px-3 py-2 text-xs leading-snug font-normal text-white shadow-lg group-focus-within/info:block group-hover/info:block"
            >
              Этот блок нужно добавить, а не то, что уже существует
            </span>
          </span>
        </label>
      </div>

      {/* удаление — прижато к низу панели, на всю ширину (mt-auto даёт зазор,
          pt-4 — минимальный отступ, когда поля занимают всю высоту) */}
      <div className="mt-auto pt-4">
        <button
          type="button"
          className={cx(btnDanger, 'w-full')}
          onClick={() => removeBlock(projectId, block.id)}
        >
          <Trash size={13} /> Удалить блок
        </button>
      </div>
    </aside>
  );
}

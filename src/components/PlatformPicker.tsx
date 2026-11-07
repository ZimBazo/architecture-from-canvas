import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PLATFORMS, type PlatformPreset } from '../types';
import { PLATFORM_ICONS } from './icons';
import { cx } from './ui';

/**
 * Выбор типа продукта — carousel из карточек: лента со snap-фиксацией, стрелки
 * ‹ › и точки-индикаторы. Все карточки одинаковой ширины; часть ленты скрыта и доступна стрелками.
 * Стрелки стоят снаружи ленты (в eigenen колонках) — карточки не уезжают под них.
 *
 * A11y (аудит 03, P1 — WCAG 1.4.1 / 3.3.2): группа — role="radiogroup" с подписью,
 * карточки — role="radio" с aria-checked: выбор больше не передаётся только цветом
 * рамки, а стрелки переключают вариант, не выходя из группы.
 */
export function PlatformPicker({
  value,
  onChange,
}: {
  value: PlatformPreset;
  onChange: (p: PlatformPreset) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(() =>
    Math.max(
      0,
      PLATFORMS.findIndex((p) => p.id === value),
    ),
  );
  const selectedIdx = Math.max(0, PLATFORMS.findIndex((p) => p.id === value));

  /** Индекс карточки, ближайшей к центру видимой области ленты. */
  const nearestIndex = (): number => {
    const c = scrollRef.current;
    if (!c) return 0;
    const cards = Array.from(c.querySelectorAll<HTMLElement>('[data-platform]'));
    const center = c.scrollLeft + c.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    cards.forEach((el, i) => {
      const dist = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    return best;
  };

  /** Привозит карточку в центр ленты, не прокручивая всю страницу. */
  const scrollToIndex = useCallback((idx: number) => {
    const container = scrollRef.current;
    const cards = container?.querySelectorAll<HTMLElement>('[data-platform]');
    const clamped = Math.max(0, Math.min(PLATFORMS.length - 1, idx));
    const card = cards?.[clamped];
    if (!container || !card) return;
    const containerRect = container.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    container.scrollTo({
      left:
        container.scrollLeft +
        (cardRect.left + cardRect.width / 2) -
        (containerRect.left + container.clientWidth / 2),
      behavior: 'smooth',
    });
  }, []);

  // Следим за выбранным значением, в том числе при переключении боковыми стрелками.
  useEffect(() => {
    scrollToIndex(selectedIdx);
  }, [scrollToIndex, selectedIdx]);

  const selectIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(PLATFORMS.length - 1, idx));
    onChange(PLATFORMS[clamped].id);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowUp'
    ) {
      return;
    }
    e.preventDefault();
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    if (buttons.length === 0) return;
    const current = buttons.findIndex((b) => b === document.activeElement);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = (current + delta + buttons.length) % buttons.length;
    buttons[nextIdx]?.focus();
    onChange(PLATFORMS[nextIdx].id);
  };

  const arrowCls =
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-600 shadow-sm transition hover:border-zinc-400 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="w-full min-w-0 overflow-hidden">
      {/* Лента ограничена шириной блока: лишние карточки обрезаются внутри неё и доступны стрелками. */}
      <div className="flex w-full min-w-0 items-center gap-2">
        <button
          type="button"
          aria-label="Предыдущий тип"
          disabled={selectedIdx === 0}
          onClick={() => selectIndex(selectedIdx - 1)}
          className={arrowCls}
        >
          <CaretLeft size={14} weight="bold" />
        </button>

        <div
          ref={scrollRef}
          role="radiogroup"
          aria-label="Что за программа?"
          onKeyDown={onKeyDown}
          onScroll={() => setActiveIdx(nearestIndex())}
          /* листаемая лента со snap-фиксацией: карточки прилипают центром при прокрутке,
             скроллбар скрыт — жест/колёсико/стрелки работают */
          className="flex min-w-0 flex-1 items-stretch gap-2 overflow-x-auto px-2 py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-mandatory"
        >
          {PLATFORMS.map((p) => {
            const I = PLATFORM_ICONS[p.id];
            const active = value === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                data-platform={p.id}
                aria-checked={active}
                onClick={() => selectIndex(PLATFORMS.findIndex((platform) => platform.id === p.id))}
                /* все карточки одинаково широкие; лента прокручивается стрелками, ширина не анимируется */
                className={cx(
                  'flex w-56 shrink-0 snap-center flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center text-xs font-semibold transition-colors',
                  active
                    ? // видимый ринг indigo-600/30 вместо почти невидимого indigo-100 (аудит 02, P1)
                      'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:bg-zinc-50',
                )}
              >
                <I size={22} />
                {p.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Следующий тип"
          disabled={selectedIdx === PLATFORMS.length - 1}
          onClick={() => selectIndex(selectedIdx + 1)}
          className={arrowCls}
        >
          <CaretRight size={14} weight="bold" />
        </button>
      </div>

      {/* точки-индикаторы: клик выбирает соответствующий тип и привозит его карточку */}
      <div className="mt-2 flex justify-center gap-1.5">
        {PLATFORMS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-label={`Показать: ${p.label}`}
            aria-current={i === activeIdx}
            onClick={() => selectIndex(i)}
            className={cx(
              'h-1.5 w-1.5 rounded-full transition',
              i === activeIdx
                ? 'scale-125 bg-primary'
                : 'theme-carousel-dot bg-zinc-300 hover:bg-zinc-400',
            )}
          />
        ))}
      </div>
    </div>
  );
}

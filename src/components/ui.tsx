import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { X } from '@phosphor-icons/react';

export const cx = (...parts: Array<string | false | null | undefined>): string =>
  parts.filter(Boolean).join(' ');

/* ==== Кнопки (аудит 02, «Форма: ритм 4/8» + P1 «shadow-sm на всём» + P3 «px-3.5 вне сетки»):
   ровно два размера — control = px-3 py-2 и control-sm = px-2.5 py-1.5;
   тени убраны (различимость дают граница и фон, тени — только плавающие слои);
   цвета — через токены (--color-primary / --color-primary-hover), не сырые классы. ==== */
export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50';
export const btnSecondary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50';
/** Квадратная иконочная кнопка (аудит 02, P2: иконочные кнопки — квадратные). */
export const btnIcon =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50';
/** Квадратная иконочная кнопка с обводкой — для хедера редактора (видимая граница, как у btnSecondary). */
export const btnIconOutline =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-500 transition hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50';
// text-red-700 вместо red-600: контраст на bg-red-50 проходит AA (аудит 03, P2)
export const btnDanger =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50';
// Контраст правок (аудит 02/03, P0/P1): placeholder-zinc-500 вместо zinc-400 (2.63:1 → 4.83:1);
// фокус — тёмный бордер и заметный ринг вместо почти невидимого ring-indigo-100.
export const inputCls =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 placeholder-zinc-500 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25';

/**
 * Лейбл поля (аудит 02, P1 «ALL-CAPS eyebrow»): без uppercase и tracking-wide —
 * обычное предложение, средний вес; капс остаётся только у чипов типов блоков и «НОВОЕ».
 */
export const fieldLabel = 'mb-1 block text-xs font-medium text-zinc-600';

/** Русское склонение числительных: plural(2, 'блок', 'блока', 'блоков') → 'блока'. */
export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** Селектор фокусируемых элементов внутри диалога (для ловушки Tab). */
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Сколько диалогов сейчас открыто: inert на фоне снимается только после закрытия последнего. */
let openDialogCount = 0;

/**
 * Модальный диалог по WAI-ARIA APG (аудит 03 P0 / аудит 04 F18):
 * role="dialog" + aria-modal + связь с заголовком; фокус входит в диалог при открытии,
 * Tab зациклен внутри (ловушка фокуса), Escape и клик по фону закрывают,
 * при закрытии фокус возвращается на элемент-инициатор.
 * Рисуется порталом в body: пока диалог открыт, фон (#root) получает inert —
 * клавиатура и скринридер не «проваливаются» в содержимое под оверлеем.
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: string;
  children: ReactNode;
  width?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // клик по фону закрывает только если mousedown И click произошли на самом оверлее:
  // случайное выделение текста внутри диалога, закончившееся на фоне, данные не теряет (аудит 03, P2)
  const backdropPressRef = useRef(false);

  // Escape + ловушка фокуса (Tab/Shift+Tab не выходят за пределы диалога)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusables.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || active === root) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || active === root) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  // фокус входит в диалог при открытии; при закрытии возвращается к инициатору;
  // фон инертен, пока открыт хотя бы один диалог
  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = dialogRef.current;
    // если внутри уже есть автофокус (ConfirmDialog фокусирует безопасную кнопку) — не перебиваем
    if (
      root &&
      !(document.activeElement instanceof HTMLElement && root.contains(document.activeElement))
    ) {
      root.focus();
    }
    openDialogCount += 1;
    document.getElementById('root')?.setAttribute('inert', '');
    return () => {
      openDialogCount -= 1;
      if (openDialogCount === 0) document.getElementById('root')?.removeAttribute('inert');
      restoreFocusRef.current?.focus();
      restoreFocusRef.current = null;
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4"
      role="presentation"
      onMouseDown={(e) => {
        backdropPressRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropPressRef.current && e.target === e.currentTarget) onClose();
        backdropPressRef.current = false;
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          // радиус-роли: поверхность = rounded-xl (аудит 02, P1 «радиус-суп»: rounded-2xl запрещён),
          // тень только у плавающих слоёв — shadow-overlay вместо универсального shadow-2xl;
          // min-w-0 предотвращает расширение диалога содержимым без переносов (carousel, длинные строки).
          'animate-modal-in flex min-w-0 max-h-[88vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-overlay outline-none',
          width,
        )}
      >
        <div className="border-b border-zinc-100 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="flex items-center gap-2 text-base font-bold text-zinc-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="-mr-1.5 shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
        </div>
        <div className="min-w-0 overflow-x-hidden overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Стилизованный диалог подтверждения — замена window.confirm (аудит 02/03, P1/P2).
 *
 * API:
 *   <ConfirmDialog
 *     open={boolean}                 // показать/скрыть
 *     onClose={() => void}           // закрытие без подтверждения (Esc, фон, «Отмена»)
 *     title={ReactNode}              // вопрос: «Удалить проект?»
 *     body={ReactNode}               // пояснение с последствиями действия
 *     confirmLabel="Удалить проект"  // кнопка-действие, формулировка с последствием
 *     cancelLabel="Оставить"         // безопасная кнопка (по умолчанию «Отмена»)
 *     danger?: boolean               // true — красная кнопка для необратимых действий
 *     onConfirm={() => void}         // вызывается по кнопке подтверждения
 *   />
 * По умолчанию фокус стоит на безопасной кнопке («Отмена»).
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Отмена',
  danger = false,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-md">
      <div className="grid gap-4">
        {body !== '' && <div className="text-sm leading-relaxed text-zinc-600">{body}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btnSecondary} autoFocus onClick={onClose}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? btnDanger : btnPrimary}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ==== Тосты (аудит 03, P0 undo / P2 обратная связь) ====
   Однослотовый глобальный тост: появляется снизу по центру, анонсируется
   скринридеру через role="status" (aria-live="polite"), скрывается сам через ~6с
   или по кнопке-действию («Отменить»). Не перекрывает панели редактора (z-40 под модалками). */

interface ToastOptions {
  /** подпись кнопки-действия, например «Отменить» */
  actionLabel?: string;
  /** действие кнопки (тост закрывается сам после вызова) */
  onAction?: () => void;
  /** автоскрытие, мс */
  duration?: number;
}

interface ToastData extends ToastOptions {
  id: number;
  message: string;
}

interface ToastStoreState {
  toast: ToastData | null;
  show: (message: string, options?: ToastOptions) => void;
  dismiss: () => void;
}

const useToastStore = create<ToastStoreState>()((set) => ({
  toast: null,
  show: (message, options = {}) =>
    set({ toast: { id: Date.now() + Math.random(), message, ...options } }),
  dismiss: () => set({ toast: null }),
}));

/** Показать тост в нижней части экрана (единственный активный тост заменяется). */
export function showToast(message: string, options?: ToastOptions): void {
  useToastStore.getState().show(message, options);
}

const TOAST_DEFAULT_MS = 6000;

/** Место монтирования тостов — один раз в App. */
export function ToastViewport() {
  const toast = useToastStore((s) => s.toast);
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(dismiss, toast.duration ?? TOAST_DEFAULT_MS);
    return () => window.clearTimeout(t);
  }, [toast, dismiss]);

  if (!toast) return null;
  // портал в body: тост живой и при открытом диалоге (фон в этот момент инертен)
  return createPortal(
    <div
      key={toast.id}
      className="animate-toast-in pointer-events-none fixed bottom-4 left-1/2 z-40 -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <div className="theme-toast pointer-events-auto flex max-w-[min(92vw,28rem)] items-center gap-2 rounded-xl bg-zinc-900 py-2 pl-4 pr-2 text-sm text-white shadow-overlay">
        <span className="min-w-0">{toast.message}</span>
        {toast.actionLabel && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              dismiss();
            }}
            className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white underline decoration-white/40 underline-offset-2 transition hover:decoration-white"
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

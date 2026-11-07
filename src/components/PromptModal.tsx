import {
  Check,
  CircleNotch,
  Copy,
  DownloadSimple,
  Lightning,
  Rocket,
  Sparkle,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { compilePrompt, type CompileTarget } from '../lib/compiler';
import { polishPrompt } from '../lib/llm';
import { downloadText } from '../lib/io';
import { copyText } from '../lib/clipboard';
import { btnGhost, btnPrimary, btnSecondary, cx, Modal } from './ui';

export function PromptModal({ target, onClose }: { target: CompileTarget; onClose: () => void }) {
  const project = useStore((s) => (s.openProjectId ? s.projects[s.openProjectId] : undefined));
  const llm = useStore((s) => s.llm);

  const base = useMemo(() => (project ? compilePrompt(project, target) : ''), [project, target]);

  const [text, setText] = useState(base);
  const [polished, setPolished] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyHint, setCopyHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const polishAbortRef = useRef<AbortController | null>(null);

  // Сброс состояния при изменении base — set-in-render по react.dev «You Might Not Need
  // an Effect» (аудит 04, F14): эффект для синхронизации state с props не нужен.
  const [lastBase, setLastBase] = useState(base);
  if (lastBase !== base) {
    setLastBase(base);
    setText(base);
    setPolished(false);
    setError(null);
  }

  // закрытие модалки отменяет идущую полировку (аудит 04, F7)
  useEffect(
    () => () => {
      polishAbortRef.current?.abort();
    },
    [],
  );

  if (!project) return null;

  const title =
    target === 'full' ? (
      <>
        <Rocket size={18} className="text-primary" /> Промпт для нейросети
      </>
    ) : (
      <>
        {/* иконка режима фичи — токен --color-feature (amber-700), а не светлый amber-500 */}
        <Lightning size={18} weight="fill" className="text-feature" /> Промпт изменения
      </>
    );

  async function handleCopy() {
    const ok = await copyText(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
      return;
    }
    // автокопирование недоступно: выделяем промпт, чтобы пользователь скопировал вручную
    const ta = textareaRef.current;
    if (ta) {
      ta.focus();
      ta.select();
    }
    setCopyHint(true);
    window.setTimeout(() => setCopyHint(false), 4000);
  }

  async function handlePolish() {
    if (polishing) return;
    setError(null);
    const ctrl = new AbortController();
    polishAbortRef.current = ctrl;
    setPolishing(true);
    try {
      const out = await polishPrompt(llm, text, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setText(out);
      setPolished(true);
    } catch (e) {
      if (ctrl.signal.aborted) return; // отменено кнопкой «Отменить» или закрытием окна — не ошибка
      setError(
        e instanceof Error
          ? e.message
          : 'Не получилось отполировать промпт. Проверь ключ нейросети и попробуй ещё раз.',
      );
    } finally {
      if (polishAbortRef.current === ctrl) polishAbortRef.current = null;
      setPolishing(false);
    }
  }

  /** Кнопка «Отменить» прерывает идущую полировку (аудит 03, P1: LLM-запрос отменяем). */
  function cancelPolish() {
    polishAbortRef.current?.abort();
  }

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-3xl"
      title={title}
    >
      <div className="grid gap-3">
        {project.blocks.length === 0 && target === 'full' && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <p>Холст пока пустой — добавь блоки, чтобы промпт получился содержательным.</p>
            {/* заметный выход из бессмысленного действия вместо молчаливой генерации (аудит 03, P3) */}
            <button type="button" className={cx(btnSecondary, 'mt-2')} onClick={onClose}>
              Вернуться к холсту
            </button>
          </div>
        )}
        {polished && (
          <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
            Промпт отполирован нейросетью.
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}
        {copyHint && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Автокопирование недоступно — промпт выделен, нажми Ctrl+C (⌘C), чтобы скопировать
            вручную.
          </div>
        )}

        <textarea
          ref={textareaRef}
          readOnly
          value={text}
          className="h-[52vh] w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-800 outline-none"
          spellCheck={false}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btnPrimary} onClick={handleCopy}>
            {copied ? (
              <>
                <Check size={14} weight="bold" /> Скопировано
              </>
            ) : (
              <>
                <Copy size={14} /> Копировать промпт
              </>
            )}
          </button>
          {/* завершение копирования анонсируется скринридеру (аудит 03, P2) */}
          {copied && <span role="status" className="sr-only">Промпт скопирован в буфер</span>}
          <button
            type="button"
            className={btnSecondary}
            onClick={() => downloadText(`${project.name.trim() || 'project'}-промпт.md`, text)}
          >
            <DownloadSimple size={14} /> Скачать .md
          </button>
          {llm.apiKey ? (
            <>
              <button
                type="button"
                className={cx(btnSecondary, 'border-violet-300 text-violet-700 hover:bg-violet-50')}
                onClick={handlePolish}
                disabled={polishing}
              >
                {polishing ? (
                  <>
                    {/* живая обратная связь на долгий запрос (аудит 02, P2) */}
                    <CircleNotch size={14} className="animate-spin" /> Нейросеть думает…
                  </>
                ) : (
                  <>
                    <Sparkle size={14} /> Полировать нейросетью
                  </>
                )}
              </button>
              {/* полировку можно прервать — запрос не висит «в вечном думании» (аудит 03, P1) */}
              {polishing && (
                <button type="button" className={btnSecondary} onClick={cancelPolish}>
                  Отменить
                </button>
              )}
              {polishing && <span role="status" className="sr-only">Нейросеть думает…</span>}
            </>
          ) : (
            // возможность видна и без ключа — с подсказкой, где его взять (аудит 03, P3)
            <>
              <button
                type="button"
                className={cx(btnSecondary, 'border-violet-200 text-violet-400')}
                disabled
              >
                <Sparkle size={14} /> Полировать нейросетью
              </button>
              <span className="text-xs text-zinc-500">
                Нужен ключ нейросети — кнопка «Нейросеть» сверху
              </span>
            </>
          )}
          <div className="ml-auto flex items-center gap-3">
            {/* возврат к исходному тексту: полировка больше не перезаписывает безвозвратно (аудит 03, P3) */}
            {!polishing && text !== base && (
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  setText(base);
                  setPolished(false);
                }}
              >
                Вернуть оригинал
              </button>
            )}
            <span className="text-xs text-zinc-500">{text.length} символов</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

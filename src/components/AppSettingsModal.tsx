import { Monitor, Moon, Sun } from '@phosphor-icons/react';
import { useId, useState } from 'react';
import { useStore, type AppTheme } from '../store';
import type { LlmSettings } from '../types';
import { checkConnection } from '../lib/llm';
import { btnPrimary, btnSecondary, cx, fieldLabel, inputCls, Modal } from './ui';

const PRESETS = [
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
];

const MODEL_HINTS = [
  'openai/gpt-4o-mini',
  'anthropic/claude-sonnet-4.5',
  'google/gemini-2.0-flash-001',
];

/** Форма живёт внутри Modal и монтируется только при открытии —
 * начальное состояние берётся из props без useEffect-синхронизации (аудит 04, F15). */
function LlmSettingsForm({
  llm,
  onClose,
  onSave,
}: {
  llm: LlmSettings;
  onClose: () => void;
  onSave: (patch: LlmSettings) => void;
}) {
  const [baseUrl, setBaseUrl] = useState(llm.baseUrl);
  const [apiKey, setApiKey] = useState(llm.apiKey);
  const [model, setModel] = useState(llm.model);
  // валидация адреса при сохранении: битый baseUrl иначе всплывёт позже
  // непонятной ошибкой «Что-то пошло не так» (аудит 03, P2)
  const [urlError, setUrlError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; text: string } | null>(null);

  const serviceFieldId = useId();
  const keyFieldId = useId();
  const modelFieldId = useId();

  function handleSave() {
    if (!/^https?:\/\/.+/i.test(baseUrl.trim())) {
      setUrlError('Адрес должен начинаться с https://');
      return;
    }
    onSave({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() });
  }

  /** Лёгкая проверка сервиса (GET /models) — результат виден сразу, до сохранения. */
  async function handleCheck() {
    if (checking || !baseUrl.trim()) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const text = await checkConnection({
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        model: model.trim(),
      });
      setCheckResult({ ok: true, text });
    } catch (e) {
      setCheckResult({
        ok: false,
        text: e instanceof Error ? e.message : 'Не получилось связаться с сервисом.',
      });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div>
        <label htmlFor={serviceFieldId} className={fieldLabel}>
          Сервис
        </label>
        <div className="flex gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.baseUrl}
              type="button"
              onClick={() => {
                setBaseUrl(p.baseUrl);
                setUrlError(null);
              }}
              className={cx(
                'rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition',
                baseUrl === p.baseUrl
                  ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:bg-zinc-50',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <input
          id={serviceFieldId}
          className={cx(inputCls, 'mt-2')}
          value={baseUrl}
          onChange={(e) => {
            setBaseUrl(e.target.value);
            setUrlError(null);
          }}
          placeholder="https://…/v1 (любой OpenAI-совместимый адрес)"
          aria-invalid={urlError !== null || undefined}
        />
        {urlError && (
          <p role="alert" className="mt-1 text-xs font-medium text-red-700">
            {urlError}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={handleCheck}
            disabled={checking || !baseUrl.trim()}
          >
            {checking ? 'Проверяю…' : 'Проверить соединение'}
          </button>
          {checkResult && (
            <p
              role={checkResult.ok ? 'status' : 'alert'}
              className={cx('min-w-0 text-xs', checkResult.ok ? 'text-emerald-700' : 'text-red-700')}
            >
              {checkResult.text}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor={keyFieldId} className={fieldLabel}>
          API-ключ
        </label>
        <input
          id={keyFieldId}
          className={inputCls}
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-…"
          autoComplete="off"
        />
      </div>

      <div>
        <label htmlFor={modelFieldId} className={fieldLabel}>
          Модель
        </label>
        <input
          id={modelFieldId}
          className={inputCls}
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="openai/gpt-4o-mini"
          list="archcanvas-models"
        />
        <datalist id="archcanvas-models">
          {MODEL_HINTS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={btnSecondary} onClick={onClose}>
          Отмена
        </button>
        <button type="button" className={btnPrimary} onClick={handleSave}>
          Сохранить
        </button>
      </div>
    </div>
  );
}

const THEME_OPTIONS: Array<{ value: AppTheme; label: string; Icon: typeof Sun }> = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
  { value: 'system', label: 'Системная', Icon: Monitor },
];

export function AppSettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const llm = useStore((s) => s.llm);
  const setLlm = useStore((s) => s.setLlm);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const [section, setSection] = useState<'appearance' | 'neural'>('appearance');

  return (
    <Modal open={open} onClose={onClose} title="Настройки">
      <div className="grid gap-5">
        <div className="flex gap-2 border-b border-zinc-200 pb-3" role="tablist" aria-label="Разделы настроек">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'appearance'}
            onClick={() => setSection('appearance')}
            className={cx(
              'rounded-lg px-3 py-2 text-sm font-semibold transition',
              section === 'appearance'
                ? 'bg-blue-50 text-blue-700'
                : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            Внешний вид
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'neural'}
            onClick={() => setSection('neural')}
            className={cx(
              'rounded-lg px-3 py-2 text-sm font-semibold transition',
              section === 'neural'
                ? 'bg-blue-50 text-blue-700'
                : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            Нейросеть
          </button>
        </div>

        {section === 'appearance' ? (
          <section role="tabpanel" aria-label="Внешний вид" className="grid gap-3">
            <h3 className="text-sm font-semibold text-zinc-800">Тема приложения</h3>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                  className={cx(
                    'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition',
                    theme === value
                      ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:bg-zinc-50',
                  )}
                >
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section role="tabpanel" aria-label="Нейросеть" className="grid gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold text-zinc-800">API-ключ:</span>
              <span
                className={cx(
                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                  llm.apiKey
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-zinc-100 text-zinc-600',
                )}
              >
                {llm.apiKey ? 'Ключ есть' : 'Не задан'}
              </span>
            </div>
            {open && (
              <LlmSettingsForm
                llm={llm}
                onClose={onClose}
                onSave={(patch) => {
                  setLlm(patch);
                  onClose();
                }}
              />
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}

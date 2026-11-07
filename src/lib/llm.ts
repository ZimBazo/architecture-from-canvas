import { BLOCK_TYPES, type BlockType, type LlmSettings, type PlatformMeta } from '../types';

/** Таймаут LLM-запроса: зависший fetch не должен держать UI «в вечном думании» (аудит 03/04, F7). */
const REQUEST_TIMEOUT_MS = 60_000;

/**
 * Один запрос к OpenAI-совместимому API.
 * signal — внешняя отмена (пользователь закрыл модалку/нажал «Отменить», этап 3 подключит кнопку).
 * Все ошибки бросаются с понятными русскими сообщениями; сырой ответ сервера уходит в console.error
 * (аудит 01, P0: «сырой текст ответа API не показывать пользователю»).
 */
async function chat(
  llm: LlmSettings,
  system: string,
  user: string,
  signal?: AbortSignal,
): Promise<string> {
  const base = llm.baseUrl.replace(/\/+$/, '');
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, REQUEST_TIMEOUT_MS);
  const onOuterAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', onOuterAbort, { once: true });
  }

  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // не отправляем Authorization при пустом ключе — часть сервисов отвечает на него ошибкой (аудит 04, F6)
        ...(llm.apiKey ? { Authorization: `Bearer ${llm.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: llm.model,
        temperature: 0.4,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e; // отменено пользователем — UI сам решает, как это показать
    if (timedOut) {
      throw new Error(
        'Нейросеть не ответила за минуту. Проверь подключение к интернету и попробуй ещё раз.',
      );
    }
    throw new Error(
      'Не получилось связаться с нейросетью. Проверь подключение к интернету и адрес сервиса в настройках нейросети.',
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (detail)
      console.error(`Ответ нейросети с ошибкой (код ${res.status}):`, detail.slice(0, 500));
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `Нейросеть не приняла запрос (код ${res.status}). Чаще всего дело в неверном API-ключе — проверь его в настройках нейросети и попробуй ещё раз.`,
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Нейросеть перегружена (код 429): превышен лимит запросов. Подожди минуту и попробуй ещё раз.',
      );
    }
    if (res.status >= 500) {
      throw new Error(
        `Сервис нейросети сейчас недоступен (код ${res.status}). Попробуй позже или выбери другую модель в настройках.`,
      );
    }
    throw new Error(
      `Нейросеть ответила ошибкой (код ${res.status}). Чаще всего дело в неверном API-ключе или названии модели — проверь их в настройках нейросети и попробуй ещё раз.`,
    );
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new Error(
      'Нейросеть вернула пустой или неожиданный ответ. Попробуй ещё раз — если повторится, смени модель в настройках нейросети.',
    );
  }
  const content = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]
    ?.message?.content;
  if (typeof content !== 'string' || content.length === 0) {
    throw new Error(
      'Нейросеть вернула пустой или неожиданный ответ. Попробуй ещё раз — если повторится, смени модель в настройках нейросети.',
    );
  }
  return content;
}

/** Вытаскивает JSON из ответа модели (умеет ```-ограждения и мусор вокруг). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Нейросеть не вернула JSON. Попробуй ещё раз или другую модель.');
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    // сырой SyntaxError («Unexpected token…») — не для пользователя (аудит 04, F13)
    throw new Error('Нейросеть вернула сломанный JSON. Попробуй ещё раз или другую модель.');
  }
}

/* ==== Проверка соединения (аудит 03, P2 «Настройки нейросети») ====
   Ошибки этой функции помечаются классом, чтобы отличие «нашей» понятной ошибки
   от сырого TypeError fetch не зависело от текста сообщения. */
class CheckError extends Error {}

/** Лёгкий запрос к сервису (GET /models) для кнопки «Проверить соединение» в настройках. */
export async function checkConnection(llm: LlmSettings): Promise<string> {
  const base = llm.baseUrl.replace(/\/+$/, '');
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 15_000);
  try {
    let res: Response;
    try {
      res = await fetch(`${base}/models`, {
        headers: llm.apiKey ? { Authorization: `Bearer ${llm.apiKey}` } : {},
        signal: ctrl.signal,
      });
    } catch {
      throw new CheckError(
        'Не получилось связаться с сервисом. Проверь адрес и подключение к интернету.',
      );
    }
    if (res.status === 401 || res.status === 403) {
      throw new CheckError(
        'Сервис ответил отказом (код 401) — похоже, API-ключ неверный или его нет.',
      );
    }
    if (!res.ok) {
      throw new CheckError(`Сервис ответил ошибкой (код ${res.status}). Проверь адрес сервиса.`);
    }
    return 'Соединение есть — сервис отвечает.';
  } catch (e) {
    if (e instanceof CheckError) throw e;
    // наш таймер прерывает запрос через 15с — это таймаут, не пользовательская отмена
    throw new CheckError('Сервис не ответил за 15 секунд. Проверь адрес и подключение.');
  } finally {
    window.clearTimeout(timer);
  }
}

export interface DraftBlock {
  type: BlockType;
  title: string;
  description: string;
}

export interface DraftLink {
  from: number;
  to: number;
}

export interface Draft {
  blocks: DraftBlock[];
  links: DraftLink[];
}

const VALID_TYPES = new Set(Object.keys(BLOCK_TYPES));

const DRAFT_SYSTEM = `Ты помогаешь человеку без опыта программирования спроектировать его идею приложения.
Ты получаешь описание идеи на обычном языке и возвращаешь ТОЛЬКО JSON (без пояснений) вида:

{
  "blocks": [
    { "type": "screen", "title": "Короткое название", "description": "Что это делает, одним-двумя простыми предложениями без технических терминов" }
  ],
  "links": [ { "from": 0, "to": 2 } ]
}

Типы блоков:
- "source" — как данные попадают в программу (загрузка, ввод, импорт)
- "storage" — что программа запоминает и хранит
- "agent" — что нейросеть/автоматизация делает сама
- "screen" — где пользователь что-то видит или делает
- "action" — куда результат уходит наружу (отправка, экспорт)
- "note" — важное уточнение, не попавшее в другие типы

Правила:
- 4–10 блоков, покрывая всю идею; не выдумывай лишнего.
- "links" — индексы (от 0) блоков из "blocks", показывающие поток «откуда куда».
- Пиши по-русски, просто и без жаргона: в описаниях не должно быть слов «API», «база данных» и других технических терминов.`;

/** Текст идеи → черновик холста (блоки + связи). */
export async function draftFromIdea(
  llm: LlmSettings,
  idea: string,
  platform: PlatformMeta,
  signal?: AbortSignal,
): Promise<Draft> {
  const user = `Идея приложения: ${idea.trim()}\nФормат продукта: ${platform.label}.\nВерни JSON.`;
  const raw = await chat(llm, DRAFT_SYSTEM, user, signal);
  const parsed = extractJson(raw) as {
    blocks?: unknown;
    links?: unknown;
  };

  // формат ответа LLM — ненадёжный вход: проверяем каждое поле (аудит 04, F13)
  const parsedBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
  const parsedLinks = Array.isArray(parsed.links) ? parsed.links : [];

  // Фильтрация блоков без названия СДВИГАЕТ индексы: у LLM они в системе координат
  // исходного массива. Держим карту «индекс модели → индекс итогового массива»,
  // иначе связи после фильтрации указывают не на те блоки (аудит 04, F3).
  const kept = parsedBlocks.flatMap(
    (b: unknown, modelIndex: number): Array<{ modelIndex: number; block: DraftBlock }> => {
      if (typeof b !== 'object' || b === null) return [];
      const rec = b as { type?: unknown; title?: unknown; description?: unknown };
      const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 60) : '';
      if (title.length === 0) return [];
      return [
        {
          modelIndex,
          block: {
            type: (typeof rec.type === 'string' && VALID_TYPES.has(rec.type)
              ? rec.type
              : 'note') as BlockType,
            title,
            description:
              typeof rec.description === 'string' ? rec.description.trim().slice(0, 400) : '',
          },
        },
      ];
    },
  );

  const blocks = kept.map(({ block }) => block);
  if (blocks.length === 0) {
    throw new Error('Нейросеть не вернула ни одного блока. Попробуй описать идею подробнее.');
  }

  const indexMap = new Map<number, number>(kept.map(({ modelIndex }, j) => [modelIndex, j]));
  const seen = new Set<string>();
  const links: DraftLink[] = [];
  for (const l of parsedLinks) {
    if (typeof l !== 'object' || l === null) continue;
    const rec = l as { from?: unknown; to?: unknown };
    const fromIndex = Number(rec.from);
    const toIndex = Number(rec.to);
    if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) continue;
    const from = indexMap.get(fromIndex);
    const to = indexMap.get(toIndex);
    if (from === undefined || to === undefined || from === to) continue;
    const key = `${from}->${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ from, to });
  }

  return { blocks, links };
}

const IMPROVE_IDEA_SYSTEM = `Ты помогаешь человеку яснее сформулировать идею приложения.
Перепиши текст простым, понятным русским языком, сохранив исходный смысл и все требования.
Не добавляй новые функции, факты или предположения. Не используй технический жаргон.
Верни только улучшенный текст без пояснений, заголовков и кавычек.`;

/** Улучшает формулировку идеи, не меняя её смысл и требования. */
export async function improveIdea(
  llm: LlmSettings,
  idea: string,
  signal?: AbortSignal,
): Promise<string> {
  const improved = (await chat(llm, IMPROVE_IDEA_SYSTEM, idea.trim(), signal)).trim();
  if (!improved) throw new Error('Нейросеть вернула пустое описание. Попробуй ещё раз.');
  return improved;
}

const POLISH_SYSTEM = `Ты редактируешь готовое техническое задание (промпт), которое будет отдано ИИ-разработчику.
Улучши его, сохранив структуру, язык (русский) и ВСЮ фактическую информацию: ничего не выдумывай и не удаляй требования.
Можно: уточнить формулировки, устранить противоречия, добавить полезные пункты в «Что считается готовностью».
Верни только итоговый текст промпта без комментариев.`;

/** Опциональная полировка скомпилированного промпта нейросетью. */
export async function polishPrompt(
  llm: LlmSettings,
  prompt: string,
  signal?: AbortSignal,
): Promise<string> {
  return chat(llm, POLISH_SYSTEM, prompt, signal);
}

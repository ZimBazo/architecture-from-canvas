import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LLM, type PlatformMeta } from '../types';
import { draftFromIdea, extractJson, improveIdea } from './llm';

const llm = DEFAULT_LLM;

const platform: PlatformMeta = {
  id: 'web',
  label: 'Веб-приложение',
  promptHint: 'веб-приложение',
};

/** Мокает fetch: LLM отвечает content-строкой внутри choices. */
function mockChatReply(content: string) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('extractJson', () => {
  it('парсит чистый JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('вытаскивает JSON из ```-ограждения с текстом вокруг', () => {
    expect(extractJson('Вот ответ:\n```json\n{"a":[1,2]}\n```\nЧто-то ещё')).toEqual({ a: [1, 2] });
  });

  it('вытаскивает JSON, окружённый мусором без ограждения', () => {
    expect(extractJson('мусор {"b":{"c":true}} мусор')).toEqual({ b: { c: true } });
  });

  it('бросает понятную ошибку на битом JSON (не сырой SyntaxError)', () => {
    expect(() => extractJson('{"a": }')).toThrowError(/сломанный JSON/);
    expect(() => extractJson('{"a": 1,}')).toThrowError(/сломанный JSON/);
  });

  it('бросает понятную ошибку, если JSON нет вовсе', () => {
    expect(() => extractJson('никакого JSON тут нет')).toThrowError(/не вернула JSON/);
  });
});

describe('improveIdea', () => {
  it('sends the original idea and returns the improved text trimmed', async () => {
    const fetchMock = mockChatReply('  Улучшенное описание идеи.  ');
    await expect(improveIdea(llm, '  Исходная идея  ')).resolves.toBe('Улучшенное описание идеи.');
    expect(fetchMock).toHaveBeenCalledOnce();
    const args = JSON.parse(JSON.stringify(fetchMock.mock.calls[0])) as [string, { body: string }];
    const requestBody = JSON.parse(args[1].body) as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(requestBody.messages[0]?.content).toContain('Не добавляй новые функции');
    expect(requestBody.messages[1]?.content).toBe('Исходная идея');
  });

  it('rejects an empty response instead of replacing the idea with blank text', async () => {
    mockChatReply('   ');
    await expect(improveIdea(llm, 'Исходная идея')).rejects.toThrowError(/пустое описание/);
  });
});

describe('draftFromIdea', () => {
  it('связи указывают на правильные блоки после отбрасывания блоков без названия', async () => {
    mockChatReply(
      JSON.stringify({
        blocks: [
          { type: 'source', title: 'Загрузка', description: 'загружаем' },
          { type: 'note', title: '   ', description: 'будет отброшен' },
          { type: 'screen', title: 'Экран', description: 'показываем' },
        ],
        // индексы — в системе координат модели: валидны 0 и 2, 1 будет отброшен
        links: [
          { from: 0, to: 2 },
          { from: 2, to: 1 },
          { from: 1, to: 0 },
          { from: 0, to: 5 },
        ],
      }),
    );
    const draft = await draftFromIdea(llm, 'идея', platform);
    expect(draft.blocks.map((b) => b.title)).toEqual(['Загрузка', 'Экран']);
    // 0→2 в терминах модели = 0→1 после фильтрации; связи с отброшенным блоком (1) и вне диапазона (5) уходят
    expect(draft.links).toEqual([{ from: 0, to: 1 }]);
  });

  it('блоки без title отбрасываются, тип по умолчанию — note, поля режутся по длине', async () => {
    mockChatReply(
      JSON.stringify({
        blocks: [
          { type: 'дрейф', title: 'Незнакомый тип', description: 'ок' },
          { type: 'note', title: 'x'.repeat(100), description: 'y'.repeat(1000) },
        ],
        links: [],
      }),
    );
    const draft = await draftFromIdea(llm, 'идея', platform);
    expect(draft.blocks).toHaveLength(2);
    expect(draft.blocks[0]?.type).toBe('note');
    expect(draft.blocks[1]?.title).toHaveLength(60);
    expect(draft.blocks[1]?.description).toHaveLength(400);
  });

  it('некорректные links (не массив, не объекты) не роняют разбор', async () => {
    mockChatReply(
      JSON.stringify({
        blocks: [{ type: 'screen', title: 'Экран', description: '' }],
        links: 'none',
      }),
    );
    const draft = await draftFromIdea(llm, 'идея', platform);
    expect(draft.blocks).toHaveLength(1);
    expect(draft.links).toEqual([]);
  });

  it('ошибки HTTP-кодов классифицируются: 401 — ключ, 429 — лимит, 5xx — сервис', async () => {
    for (const [status, pattern] of [
      [401, /код 401[\s\S]*ключ/u],
      [403, /код 403[\s\S]*ключ/u],
      [429, /код 429[\s\S]*лимит/u],
      [503, /код 503/u],
    ] as Array<[number, RegExp]>) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('error body', { status })),
      );
      await expect(draftFromIdea(llm, 'идея', platform)).rejects.toThrowError(pattern);
    }
  });

  it('сырой ответ сервера уходит в console.error, а не пользователю', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{"error":"Insufficient credits"}', { status: 402 })),
      );
      await expect(draftFromIdea(llm, 'идея', platform)).rejects.toThrowError(/код 402/);
      expect(errSpy).toHaveBeenCalled();
      expect(errSpy.mock.calls.some((c) => String(c[1]).includes('Insufficient credits'))).toBe(
        true,
      );
    } finally {
      errSpy.mockRestore();
    }
  });

  it('сетевая ошибка превращается в понятное сообщение про подключение', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    await expect(draftFromIdea(llm, 'идея', platform)).rejects.toThrowError(/связаться/);
  });
});

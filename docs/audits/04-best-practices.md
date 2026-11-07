# Аудит инженерных практик

**Дата:** 2026-11-07
**Аудитор:** агент инженерных практик
**Стек (проверен по `package.json`):** Vite `^7.3.7`, React `^19.3.1` + react-dom `^19.3.1`, TypeScript `~5.9.3`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), Zustand `^5.1.0`, `@xyflow/react` `^12.12.1`, `@phosphor-icons/react` `^2.1.10`, Vitest `^5.1.0`.

Приоритеты: **P0** — живой баг / потеря данных; **P1** — существенный риск архитектуры, безопасности или тулинга; **P2** — заметное улучшение; **P3** — полировка.

---

## Источники (URL + выводы)

1. **react.dev — «You Might Not Need an Effect»** — <https://react.dev/learn/you-might-not-need-an-effect>
   Вывод: состояние, вычислимое из props/state, не должно дублироваться в `useState` + `useEffect` — это «wasteful render pass»; данные для рендера деривируются в рендере (при дорогих вычислениях — `useMemo`); сброс состояния при изменении пропа — через `key` или set-in-render, а не эффект; эффекты — только для синхронизации с внешними системами.
2. **react.dev — Error Boundaries** — <https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary>
   Вывод: в React нет встроенного `<ErrorBoundary>`; официальная рекомендация — классовый компонент с `getDerivedStateFromError` или пакет **`react-error-boundary`** («you can use the `react-error-boundary` package which does that for you»).
3. **Zustand — persist middleware** — <https://zustand.docs.pmnd.rs/reference/integrations/persisting-store-data.html>
   Вывод: при смене схемы хранимых данных нужны `version` (по умолчанию `0`) и `migrate`; «if the version in the storage does not match the version in the code, the stored value won't be used»; дефолтный `merge` — **shallow**, поэтому вложенные объекты (например, `llm`) при частично сохранённом стейте молча теряют новые поля; `partialize` — для выборочного сохранения.
4. **Zustand — «Prevent rerenders with useShallow»** — <https://zustand.docs.pmnd.rs/learn/guides/prevent-rerenders-with-use-shallow.html>
   Вывод: селектор должен возвращать примитивы/стабильные ссылки; для объектов/массивов, собираемых в селекторе, — `useShallow`; атомарные селекторы предпочтительнее одного «широкого».
5. **React Flow — Performance** — <https://reactflow.dev/learn/advanced-use/performance>
   Вывод: кастомные ноды/эджи — в `React.memo`; обработчики — `useCallback`, объектные пропсы — `useMemo`; не подписываться на весь массив `nodes` с фильтрацией (лишние ререндеры на каждом drag/pan) — держать производные данные отдельным полем.
6. **React Flow — `useNodesState`** — <https://reactflow.dev/api-reference/hooks/use-nodes-state>
   Вывод: хук создан «to make prototyping easier»; в проде допустимо, но «you may want to use a more sophisticated state management solution like Zustand instead»; `setNodes` заменяет весь массив целиком.
7. **React Flow — API `<ReactFlow>` (`proOptions`)** — <https://reactflow.dev/api-reference/react-flow>
   Вывод: атрибуцию можно убирать только подписчикам: «Please only remove the attribution if you have a React Flow subscription».
8. **Tailwind CSS v4.0 (release)** — <https://tailwindcss.com/blog/tailwindcss-v4>
   Вывод: конфигурация CSS-first через `@theme` (токены становятся CSS-переменными), `@import "tailwindcss"`, авто-детекция контента; динамически склеенные имена классов (`bg-${x}-100`) по-прежнему не работают — нужны полные статические строки.
9. **MDN — `document.execCommand()`** — <https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand>
   Вывод: метод **deprecated и non-standard** («Avoid using this feature in new projects»); замена — Clipboard API (`navigator.clipboard.writeText`).
10. **@phosphor-icons/react (npm README)** — <https://www.npmjs.com/package/@phosphor-icons/react>
    Вывод: tree-shaking именованных импортов работает; но импорт из главного модуля может быть медленным в dev («some bundlers may eagerly transpile all 9,000+ modules»); для SSR/RSC — `/dist/ssr`, для быстрого dev — точечные импорты `@phosphor-icons/react/dist/csr/<Icon>`.
11. **OWASP Session Management Cheat Sheet / Pragmatic Web Security** — <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>, <https://pragmaticwebsecurity.com/articles/spasec/secure-browser-storage-the-facts.html>
    Вывод: `localStorage` читается любым JS на странице — любой XSS крадёт сохранённые секреты; секреты (включая API-ключи) не должны жить в браузере, лучший вариант — прокси через бэкенд; если бэкенда нет — осознанный принятый риск с минимизацией (CSP, без persist по умолчанию).
12. **Vite — Build Options / Announcing Vite 7** — <https://vite.dev/config/build-options>, <https://vite.dev/guide/build>, <https://vite.dev/blog/announcing-vite7>
    Вывод: `build.chunkSizeWarningLimit` по умолчанию 500 kB (в несжатом виде); сплит — `build.rollupOptions.output.manualChunks` или динамический `import()`; **Vite 7 требует Node 20.19+ / 22.12+** → в `package.json` нужен `engines`.
13. **ESLint 9 flat config + typescript-eslint + react-hooks** — <https://typescript-eslint.io>, <https://www.npmjs.com/package/eslint-plugin-react-hooks>
    Вывод: актуальный минимум для React+TS проекта — `eslint.config.js` (flat) c `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks` (есть готовый flat-preset), `eslint-plugin-react-refresh`; `.eslintrc` — legacy.

---

## Находки

### [P0] Импорт `.json` молча теряет подписи связей (`label`)

- **Где:** `src/lib/io.ts:50-56`
- **Как сейчас:**
  ```ts
  const links = linksRaw.flatMap((l) => {
    if (!isObj(l) || typeof l.id !== 'string' || typeof l.from !== 'string' || typeof l.to !== 'string') {
      return [];
    }
    if (!ids.has(l.from) || !ids.has(l.to) || l.from === l.to) return [];
    return [{ id: l.id, from: l.from, to: l.to }];
  });
  ```
- **Нарушение:** `Link.label` — часть модели (`src/types.ts:124-129`), компилятор выводит его в промпт (`src/lib/compiler.ts:53-54`). Экспорт пишет `label` в файл (`JSON.stringify(project)`), а импорт его отбрасывает: цикл «экспорт → импорт» — с потерей данных. Это классический gap отсутствия round-trip теста.
- **Как исправить:**
  ```ts
  return [{ id: l.id, from: l.from, to: l.to, ...(typeof l.label === 'string' && l.label.trim() ? { label: l.label } : {}) }];
  ```
  и добавить round-trip тест: `normalizeProject(JSON.parse(JSON.stringify(project)))` сохраняет `blocks`, `links[].label`, `platform`, `existingSystemNote`.

### [P0] `normalizeProject`: хак с `PLATFORMS.some` при выборе `id` + отсутствие дедупликации блоков

- **Где:** `src/lib/io.ts:64` (и `src/lib/io.ts:29-47`)
- **Как сейчас:**
  ```ts
  id: typeof raw.id === 'string' && raw.id.length > 0 && !PLATFORMS.some((p) => p.id === raw.id) ? raw.id : uid(),
  ```
- **Нарушение:** проверка сравнивает **id проекта** с id **платформ** (`'web' | 'telegram' | ...`). Это бессмысленная защита (UUID проекта никогда не равен `'web'`) и явно ошибочный/остаточный хак: коллизия с существующими проектами уже корректно решается в `src/store.ts:174` (`project.id && !get().projects[project.id] ? project.id : uid()`). Условие усложняет чтение и скрывает реальное место решения проблемы. Кроме того, `normalizeProject` **не дедуплицирует** `b.id` внутри `blocks`: файл с двумя одинаковыми `id` даст дубли ключей нод React Flow и невалидные связи.
- **Как исправить:**
  ```ts
  // io.ts — убрать PLATFORMS из выбора id:
  id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : uid(),
  ```
  Дедупликация блоков:
  ```ts
  const seen = new Set<string>();
  for (const b of blocksRaw) {
    if (!isObj(b) || typeof b.id !== 'string' || b.id.length === 0 || seen.has(b.id)) continue;
    seen.add(b.id);
    // ...
  }
  ```

### [P0] `draftFromIdea`: индексы связей считаются по отфильтрованному массиву — связи «съезжают»

- **Где:** `src/lib/llm.ts:101-125`
- **Как сейчас:**
  ```ts
  const blocks: DraftBlock[] = (parsed.blocks ?? [])
    .map((b) => ({ /* ... */ }))
    .filter((b) => b.title.length > 0);      // ← индексы сдвинулись
  // ...
  for (const l of parsed.links ?? []) {
    const from = Number(l.from);              // ← но индексы от LLM — по НЕфильтрованному списку
    const to = Number(l.to);
  ```
- **Нарушение:** LLM возвращает `links` в индексах своего массива `blocks`. После `.filter()` блоки без title выпадают, и каждый последующий индекс сдвигается на количество удалённых до него. `Home.handleDraft` (`src/components/Home.tsx:56-66`) расставляет связи по этим индексам (`ids[l.from]`) — стрелки указывают **не на те блоки** (или на соседний). Нарушение «программа должна валидировать внешние данные целиком, а не частично» — валидация блоков и связей разорвана.
- **Как исправить:** маппинг старых индексов на новые:
  ```ts
  const parsedBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
  const kept = parsedBlocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => typeof b.title === 'string' && b.title.trim().length > 0);
  const indexMap = new Map(kept.map(({ i }, j) => [i, j]));
  const blocks = kept.map(({ b }) => ({ /* как сейчас */ }));
  // в цикле по links:
  const from = indexMap.get(Number(l.from));
  const to = indexMap.get(Number(l.to));
  if (from === undefined || to === undefined) continue;
  ```
  и покрыть тестом (draftFromIdea с мок-ответом, где один блок без title).

### [P0] Канва целиком пересобирается на каждое нажатие клавиши (useEffect-синхронизация)

- **Где:** `src/components/Canvas.tsx:56-66` (и `src/components/Canvas.tsx:68-78`)
- **Как сейчас:**
  ```ts
  // канва — отражение стора: пересобираем при изменении блоков/выделения
  useEffect(() => {
    setNodes(
      blocks.map((b) => ({
        id: b.id, type: 'block' as const, position: b.position,
        data: { block: b }, selected: selectedBlockId === b.id,
      })),
    );
  }, [blocks, selectedBlockId, setNodes]);
  ```
- **Нарушение:** прямое нарушение react.dev «You Might Not Need an Effect» (источник 1): «If you're updating state in an Effect when props/state change… don't. It causes a wasteful render pass» — здесь ровно этот анти-паттерн, усиленный тем, что `updateBlock` в Inspector (`src/components/Inspector.tsx:85-97`) создаёт новый массив `blocks` на **каждый keystroke**. Последствия: `setNodes` заменяет **все** объекты нод (в т.ч. их `position` и `data`) → все `BlockNode` ререндерятся при наборе текста; сбрасывается внутреннее состояние нод React Flow; есть окно гонки с идущим drag (эффект затирает локальные позиции `onNodesChange` позициями из стора); выделение — два источника истины (RF управляет `node.selected` через `onNodesChange`, а эффект перезаписывает его из стора). React Flow прямо документирует, что `useNodesState` — «to make prototyping easier», а для продакшена рекомендует Zustand (источник 6) — но тогда синхронизация должна быть точечной, а не full-replace.
- **Как исправить (минимальный, безопасный вариант):** слить изменения точечно, не затирая незатронутые ноды, и отдать селекцию React Flow (в сторе `selectedBlockId` остаётся только для Inspector):
  ```ts
  useEffect(() => {
    setNodes((nds) => {
      const byId = new Map(blocks.map((b) => [b.id, b]));
      const kept = nds.flatMap((n) => {
        const b = byId.get(n.id);
        if (!b) return [];
        const changed = n.data.block !== b;
        return changed ? [{ ...n, data: { block: b } }] : [n];
      });
      const added = blocks
        .filter((b) => !nds.some((n) => n.id === b.id))
        .map((b) => ({ id: b.id, type: 'block' as const, position: b.position, data: { block: b } }));
      return [...kept, ...added];
    });
  }, [blocks, setNodes]);
  ```
  В связке с `memo` для `BlockNode` (находка 9) при наборе текста ререндерится ровно одна нода, а drag не прерывается. Полностью идемпотентный вариант — деривация `nodes` через `useMemo` + `onNodesChange`, который пишет позиции в стор только на `dragging === false`, а `BlockNode` читает контент из zustand по `node.id` (текстовые правки вообще не трогают RF-стейт); выбрать его, если частых перерисовок канвы всё ещё много.

### [P1] persist без `version` и `migrate` — первая же смена схемы молча портит данные

- **Где:** `src/store.ts:182-189`
- **Как сейчас:**
  ```ts
  {
    name: 'archcanvas-v1',
    partialize: (s) => ({ projects: s.projects, llm: s.llm, openProjectId: s.openProjectId }),
  }
  ```
- **Нарушение:** официальная документация persist (источник 3): при несовпадении версий «the stored value won't be used» **только если** версии различаются; здесь `version` не задан (по умолчанию `0`) с обеих сторон, поэтому миграций не существует вовсе, а дефолтный **shallow** `merge` (`{ ...currentState, ...persistedState }`) при любом изменении формы данных (переименование поля, `blocks` из массива → запись, новое обязательное поле в `llm`) тихо склеит несовместимые схемы. Следствие — либо битые проекты (краш рендера в Editor), либо молчаливая потеря. Вложенный `llm` особенно уязвим: shallow merge заменит весь объект целиком, и новые поля `LlmSettings` у старых пользователей станут `undefined`.
- **Как исправить:**
  ```ts
  {
    name: 'archcanvas-v1',
    version: 1,
    migrate: (persisted: unknown, version: number) => {
      const p = (persisted ?? {}) as Partial<AppState>;
      // пример будущей миграции: if (version < 2) { ...переименовать/починить поля... }
      return p;
    },
    partialize: (s) => ({ projects: s.projects, llm: s.llm, openProjectId: s.openProjectId }),
  }
  ```
  Правило на будущее: любое ломающее изменение схемы persist-данных = `version + 1` + ветка в `migrate`.

### [P1] API-ключ в `localStorage` (persist) и отправка на произвольный `baseUrl` — принятый риск без документации

- **Где:** `src/store.ts:184-188` (`partialize` сохраняет `llm` с `apiKey`), `src/lib/llm.ts:6-20` (`fetch` с `Authorization` на `llm.baseUrl`), `src/components/LlmSettingsModal.tsx:79-89`, `README.md` («ключ хранится только в браузере»)
- **Как сейчас:** `partialize: (s) => ({ projects: s.projects, llm: s.llm, ... })` — ключ попадает в localStorage в открытом виде; любое XSS-вложение (или вредоносное расширение) читает его. Пользователь также может указать любой `baseUrl` — ключ уйдёт на этот домен.
- **Нарушение:** OWASP (источник 11): «data stored via the `localStorage` API is accessible by any page loaded from the same origin» — хранить секреты в localStorage не рекомендуется; для API-ключей каноничный путь — бэкенд-прокси, которого в этом приложении по дизайну нет. Значит риск неизбежен, но он **не задокументирован** как принятый и не минимизирован: нет CSP, ключ persist'ится навсегда (а не на сессию).
- **Как исправить (минимизация для serverless-приложения):**
  1. Документировать риск явно в README и в подписи под полем ключа: «ключ читается любым скриптом на этой странице — не используйте ключ с большим лимитом».
  2. Рассмотреть хранение ключа в `sessionStorage` (чистится при закрытии вкладки): `storage: createJSONStorage(() => sessionStorage)` только для `llm` (отдельный мини-стор), а `projects` оставить в localStorage.
  3. Добавить CSP в `index.html` (`default-src 'self'; connect-src 'self' https:;`), запретив инлайн-скрипты — снижает вероятность XSS-кражи.
  4. Не отправлять `Authorization` при пустом ключе: `...(llm.apiKey ? { Authorization: \`Bearer ${llm.apiKey}\` } : {})`.

### [P1] `fetch` без AbortController/таймаута; 429 и 5xx не различаются; запрос нельзя отменить

- **Где:** `src/lib/llm.ts:4-33`
- **Как сейчас:**
  ```ts
  const res = await fetch(`${base}/chat/completions`, { method: 'POST', headers: {...}, body: ... });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Нейронка ответила ошибкой (${res.status}). ${text.slice(0, 300)}`);
  }
  ```
- **Нарушение:** зависший/медленный LLM-запрос висит неограниченно долго (браузерных таймаутов недостаточно, UI в состоянии `drafting`/`polishing` заблокирован); закрытие модалки (`PromptModal`) не отменяет полировку; 429 (rate limit, часто с `Retry-After`) и 5xx показываются пользователю одинаково техническим текстом. Фон React-доков (источник 1) — асинхронные запросы обязаны поддерживать отмену/игнорирование устаревших результатов.
- **Как исправить:**
  ```ts
  async function chat(llm: LlmSettings, system: string, user: string, signal?: AbortSignal): Promise<string> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60_000);
    const res = await fetch(`${base}/chat/completions`, {
      ...opts,
      signal: signal ?? ctrl.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) {
      if (res.status === 429) throw new Error('Нейронка перегружена (429). Подожди минуту и попробуй снова.');
      if (res.status === 401 || res.status === 403) throw new Error('Ключ не принят сервисом (401). Проверь ключ в настройках.');
      if (res.status >= 500) throw new Error('Сервис недоступен (5xx). Попробуй позже или другую модель.');
      throw new Error(`Нейронка ответила ошибкой (${res.status}).`);
    }
    // ...
  }
  ```
  Прокинуть `AbortSignal` из UI: в `PromptModal` — `abortRef.current = new AbortController()` и `onClose` → `abort()`, в `Home.handleDraft` — игнорировать `AbortError` (`e.name !== 'AbortError' && setError(...)`).

### [P1] Нет ErrorBoundary — битые persist-данные кладут всё приложение в белый экран

- **Где:** `src/main.tsx:7-11`, `src/App.tsx`
- **Как сейчас:**
  ```tsx
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  ```
- **Нарушение:** react.dev (источник 2): без ErrorBoundary любая ошибка рендера размонтирует всё дерево. Приложение рендерит данные из localStorage без валидации при загрузке (persist `merge` shallow, см. находку 5; `importProject` не прогоняет данные через `normalizeProject` — `src/store.ts:173-180`): один битый `blocks` в хранилище → `project.blocks.filter` бросает → белый экран без шанса даже открыть список проектов. Официальная рекомендация React — `react-error-boundary`.
- **Как исправить:**
  ```bash
  npm i react-error-boundary
  ```
  ```tsx
  // main.tsx
  <ErrorBoundary fallback={<p>Что-то сломалось. <button onClick={() => { localStorage.removeItem('archcanvas-v1'); location.reload(); }}>Сбросить данные</button></p>}>
    <App />
  </ErrorBoundary>
  ```
  Дополнительно: при hydrate прогонять проекты через `normalizeProject` (она уже есть) — дешёвая самозащита стора.

### [P1] `BlockNode` без `React.memo` — ререндер всех нод на любое изменение канвы

- **Где:** `src/components/BlockNode.tsx:8`
- **Как сейчас:**
  ```tsx
  export function BlockNode({ data, selected }: NodeProps<BlockFlowNode>) { ... }
  ```
- **Нарушение:** документация React Flow (источник 5): «Components passed to `<ReactFlow>` (including custom nodes and edges) should be wrapped in `React.memo`». Сегодня любой ререндер `CanvasInner` (а он подписан на весь `project` — `src/components/Canvas.tsx:40`) перерисовывает все ноды; в сочетании с находкой 4 — на каждый keystroke.
- **Как исправить:**
  ```tsx
  export const BlockNode = memo(function BlockNode({ data, selected }: NodeProps<BlockFlowNode>) { ... });
  ```
  (`memo` уже импортирован в React 19 из `react`; убедиться, что `nodeTypes` остаётся модульной константой — сейчас корректно, `src/components/Canvas.tsx:24`.)

### [P1] Тестируется только компилятор: `normalizeProject`, `draftFromIdea`, store-действия не покрыты

- **Где:** `src/lib/compiler.test.ts` (единственный тест), `vite.config.ts:7-10`
- **Как сейчас:** единственный файл тестов покрывает `compilePrompt`; `npm test` = `vitest run`.
- **Нарушение:** обе P0-находки из `io.ts` (потеря `label`, хак с id) и P0 из `llm.ts` (съехавшие индексы) — это ровно те классы багов, которые ловятся юнит-тестами за минуты. Чистые функции (`normalizeProject`, `extractJson`/`draftFromIdea` с мок-`fetch`, все действия store) тестируются без DOM; среда `node` для этого подходит. Отсутствие тестов store-действий нарушает базовое правило: бизнес-логика (dedup ссылок в `addLink`, каскадное удаление в `removeBlock`, `applyFeature`) обязана иметь тесты.
- **Как исправить:** добавить `src/lib/io.test.ts` (round-trip экспорт→импорт, мусорный JSON, дубликаты id, потеря `label`), `src/lib/llm.test.ts` (мок `fetch` → fenced JSON, невалидный JSON, сдвиг индексов, 429), `src/store.test.ts` (`createProject`/`addBlock`/каскад `removeBlock`/дедуп `addLink`/`applyFeature`). Пример:
  ```ts
  import { describe, expect, it } from 'vitest';
  import { normalizeProject } from './io';
  import type { Project } from '../types';

  const project: Project = {
    id: 'p1', name: 'x', goal: '', platform: 'web',
    blocks: [
      { id: 'b1', type: 'screen', title: 't', description: '', position: { x: 0, y: 0 } },
      { id: 'b2', type: 'note', title: 'n', description: '', position: { x: 1, y: 0 } },
    ],
    links: [{ id: 'l1', from: 'b1', to: 'b2', label: 'раз в неделю' }],
    createdAt: 1, updatedAt: 1,
  };

  it('сохраняет label связей при round-trip', () => {
    const out = normalizeProject(JSON.parse(JSON.stringify(project)));
    expect(out?.links[0]?.label).toBe('раз в неделю');
  });

  it('отбрасывает дубликаты id блоков', () => {
    const dirty = { ...project, blocks: [...project.blocks, project.blocks[0]] };
    expect(normalizeProject(dirty)?.blocks).toHaveLength(2);
  });
  ```

### [P1] Нет ESLint, Prettier, `engines` и lint-скрипта вообще

- **Где:** `package.json:6-28` (scripts/devDependencies), отсутствие `eslint.config.js`
- **Как сейчас:**
  ```json
  "scripts": { "dev": "vite", "build": "tsc --noEmit && vite build", "preview": "vite preview", "test": "vitest run" }
  ```
- **Нарушение:** для 2026 дефолт React+TS проекта — ESLint 9 flat config с `typescript-eslint` и `eslint-plugin-react-hooks` (источник 13). Сейчас `react-hooks/exhaustive-deps` не проверяется (а в проекте как раз эффект-синхронизация — находка 4), нет проверки неиспользуемых импортов иконок, нет единого форматтера. Vite 7 требует Node 20.19+/22.12+ (источник 12), но `engines` не задан — проект может запуститься на несовместимом Node.
- **Как исправить:**
  ```bash
  npm i -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh prettier
  ```
  ```js
  // eslint.config.js
  import js from '@eslint/js';
  import tseslint from 'typescript-eslint';
  import reactHooks from 'eslint-plugin-react-hooks';
  import reactRefresh from 'eslint-plugin-react-refresh';

  export default tseslint.config(
    { ignores: ['dist'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      files: ['**/*.{ts,tsx}'],
      plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
      rules: { ...reactHooks.configs.recommended.rules, 'react-refresh/only-export-components': 'warn' },
    },
  );
  ```
  ```json
  // package.json
  "engines": { "node": ">=20.19" },
  "scripts": { "lint": "eslint .", "format": "prettier --write src", "test": "vitest run", "build": "tsc --noEmit && vite build" }
  ```

### [P2] `proOptions={{ hideAttribution: true }}` без подписки React Flow Pro

- **Где:** `src/components/Canvas.tsx:151-152`
- **Как сейчас:** `proOptions={{ hideAttribution: true }}`
- **Нарушение:** официальная документация (источник 7): «Please only remove the attribution if you have a React Flow subscription». Проект бесплатный и подписки не имеет — уплытка атрибуции нарушает условия использования MIT-библиотеки.
- **Как исправить:** удалить `proOptions={{ hideAttribution: true }}` из `<ReactFlow>` (либо оформить подписку, если проект станет коммерческим и логотип мешает).

### [P2] `extractJson`: сырой `SyntaxError` пользователю; `parsed.links` не проверяется на массив

- **Где:** `src/lib/llm.ts:36-45` (extractJson), `src/lib/llm.ts:96-99,116` (каст и итерация)
- **Как сейчас:**
  ```ts
  return JSON.parse(candidate.slice(start, end + 1));   // сырая ошибка наружу
  // ...
  const parsed = extractJson(raw) as { blocks?: ...; links?: ... };   // as-каст без проверки
  for (const l of parsed.links ?? []) { ... }
  ```
- **Нарушение:** `JSON.parse` бросает `SyntaxError` с английским техническим текстом («Unexpected token...») — он попадает в UI через `Home.handleDraft` (catch показывает `e.message`). Если модель вернула обрезанный JSON — пользователь видит нерусский отладочный мусор. Если LLM вернул `"links": "none"` (строка/объект) — `for...of` по неитерируемому бросит `TypeError`. Формат ответа LLM — ненадёжный вход, и каждое поле должно валидироваться (блоки валидируются, `links` — только наполовину).
- **Как исправить:**
  ```ts
  function extractJson(text: string): unknown {
    // ...как сейчас...
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {
      throw new Error('Нейронка вернула сломанный JSON. Попробуй ещё раз или другую модель.');
    }
  }
  ```
  ```ts
  const parsedBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
  const parsedLinks = Array.isArray(parsed.links) ? parsed.links : [];
  ```

### [P2] `PromptModal`: «теневое» состояние `useState(base)` + `useEffect(setText)` — задокументированный анти-паттерн

- **Где:** `src/components/PromptModal.tsx:15-25`
- **Как сейчас:**
  ```tsx
  const [text, setText] = useState(base);
  // ...
  useEffect(() => {
    setText(base);
    setPolished(false);
    setError(null);
  }, [base]);
  ```
- **Нарушение:** react.dev «You Might Not Need an Effect», пункт 1 (источник 1): синхронизация state с props через эффект — анти-паттерн («Avoid: redundant state + Effect»). Рекомендованные альтернативы: сброс через `key` или set-in-render.
- **Как исправить (самый простой — key):** монтировать модалку с ключом от базы:
  ```tsx
  // Editor.tsx
  <PromptModal key={`${target}-${project.updatedAt}`} target={promptTarget} onClose={() => setPromptTarget(null)} />
  ```
  и в `PromptModal` оставить `const [text, setText] = useState(base)` без эффекта. Либо set-in-render по документации: `if (base !== lastBase) { setLastBase(base); setText(base); setPolished(false); setError(null); }`.

### [P2] Модалки инициализируют форму эффектом от стора — эффект вместо сброса по `key`

- **Где:** `src/components/ProjectSettingsModal.tsx:25-32`, `src/components/LlmSettingsModal.tsx:26-32`
- **Как сейчас:**
  ```tsx
  useEffect(() => {
    if (open && project) { setName(project.name); setGoal(project.goal); /* ... */ }
  }, [open, project]);
  ```
- **Нарушение:** тот же анти-паттерн «effect синхронизирует state с props» (источник 1). Дополнительно в `LlmSettingsModal` зависимость `[open, llm]` шире, чем нужно: любое обновление `llm` при открытом окне затирает недосохранённый ввод пользователя.
- **Как исправить:** сброс по `key` — монтировать содержимое формы только при открытии:
  ```tsx
  {open && <FormFields key="settings" project={project} onClose={onClose} />}
  ```
  либо сохранить `useState(() => project.name)` + set-in-render при `open !== prevOpen` по образцу из документации.

### [P2] Цвета блоков продублированы в двух местах: `NODE_COLORS` (hex) vs `BLOCK_TYPES` (tailwind-классы)

- **Где:** `src/components/Canvas.tsx:29-36` vs `src/types.ts:16-65`; связка `PLATFORM_ICONS` (`src/components/icons.tsx:28-34`) типизирована корректно
- **Как сейчас:**
  ```ts
  const NODE_COLORS: Record<BlockType, string> = { screen: '#3b82f6', storage: '#f59e0b', ... };
  // и отдельно в types.ts:
  chip: 'bg-blue-100 text-blue-700', border: 'border-blue-300', headerBg: 'bg-blue-50',
  ```
- **Нарушение:** две независимые карты одного и того же факта («цвет типа блока»): смена палитры требует правки в двух файлах и легко рассинхронизируется (уже сейчас `blue`/`#3b82f6` — ручное соответствие). Это нарушение принципа single source of truth; типизация `Record<BlockType, ...>` лишь гарантирует полноту, а не согласованность значений.
- **Как исправить:** добавить hex в `BlockTypeMeta`:
  ```ts
  // types.ts
  interface BlockTypeMeta { type: BlockType; label: string; hint: string; chip: string; border: string; headerBg: string; /** цвет для MiniMap */ color: string; }
  // Canvas.tsx
  const nodeColor = useCallback((n: Node) => { const b = (n as BlockFlowNode).data?.block; return b ? BLOCK_TYPES[b.type].color : '#a1a1aa'; }, []);
  ```

### [P2] 540 kB одним чанком, сплит не настроен

- **Где:** `vite.config.ts:5-11`; артефакт `dist/assets/index-BsKhwjvo.js` — 540 kB (167 kB gzip), CSS 37 kB
- **Как сейчас:**
  ```ts
  export default defineConfig({ plugins: [react(), tailwindcss()], test: {...} });
  ```
- **Нарушение:** чанк превышает дефолтный `chunkSizeWarningLimit` 500 kB (источник 12) — Vite уже предупреждение выдаёт на `build`. Вся польза (react-dom + @xyflow/react + приложение) в одном файле: любое изменение кода приложения инвалидирует кэш всего бандла для пользователя. Иконки Phosphor tree-shake'нуты (проверено: неиспользуемых иконок в артефакте нет), основная масса — react-dom и @xyflow/react.
- **Как исправить:**
  ```ts
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          flow: ['@xyflow/react'],
        },
      },
    },
  },
  ```
  Плюс опционально ленивая загрузка тяжёлых модалок: `const PromptModal = lazy(() => import('./PromptModal'))` (компилятор промпта и LLM-код уходят из критического пути первого рендера).

### [P2] Модалка без `role="dialog"`, фокус-трапа и связи заголовка

- **Где:** `src/components/ui.tsx:42-62`
- **Как сейчас:**
  ```tsx
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4" onMouseDown={...}>
    <div className={cx('flex max-h-[88vh] ...')}>
      <div className="border-b ...">
        <h2 ...>{title}</h2>
  ```
- **Нарушение:** WAI-ARIA dialog pattern: контейнер должен иметь `role="dialog"` + `aria-modal="true"` + `aria-labelledby` на заголовок; фокус должен помещаться внутрь при открытии, оставаться в ловушке (Tab-цикл) и возвращаться на кнопку-инициатор при закрытии. Сейчас Escape работает (хорошо), но Tab уводит фокус под оверлей, скринридер не анонсирует диалог, фон не инертен.
- **Как исправить (минимум руками, лучше — пакет):**
  ```bash
  npm i react-aria-components   # или useFocusTrap / <dialog>
  ```
  Ручной минимум:
  ```tsx
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => prev?.focus();
  }, [open]);
  // ...
  <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ...>
    <h2 id={titleId} ...>{title}</h2>
  ```
  и Tab-цикл через обработчик `onKeyDown` (Tab на последнем элементе → первый).

### [P2] `<label>` не связаны с полями ввода (`htmlFor`/`id`)

- **Где:** `src/components/Home.tsx:125-133,137-140,144-152`; `src/components/Inspector.tsx:61-75,77-87,89-99`; `src/components/ProjectSettingsModal.tsx:49-57` (и далее); `src/components/LlmSettingsModal.tsx:47-72,75-86,92-107`
- **Как сейчас:**
  ```tsx
  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
    Название
  </label>
  <input className={inputCls} placeholder="Например: Трекер привычек" value={name} onChange={...} />
  ```
- **Нарушение:** во всех формах проекта `<label>` не ассоциирован с полем (нет `htmlFor`/`id`): клик по подписи не фокусирует поле, скринридер не объявляет имя поля. Единственная корректная группа — чекбокс «Новое/изменение» в `Inspector.tsx:101-112` (input внутри label). Ошибки — не `aria-live` (см. находку 30).
- **Как исправить:**
  ```tsx
  <label htmlFor="project-name" className="...">Название</label>
  <input id="project-name" className={inputCls} ... />
  ```
  (id нужны уникальные на экран; в `LlmSettingsModal` — `llm-key`, `llm-base`, `llm-model` и т.д.)

### [P2] `handleDraft`: до 2N+1 синхронных записей в localStorage вместо одной

- **Где:** `src/components/Home.tsx:53-71`
- **Как сейчас:**
  ```ts
  const draft = await draftFromIdea(llm, idea, platformMeta);
  const projectId = createProject(name, platform, idea.trim());
  const ids = draft.blocks.map((b, i) => {
    const id = addBlock(projectId, b.type, {...});
    updateBlock(projectId, id, { title: b.title, description: b.description });
    return id;
  });
  for (const l of draft.links) addLink(projectId, ids[l.from], ids[l.to]);
  ```
- **Нарушение:** каждое действие store триггирует persist → сериализация всего `projects` в JSON + запись в localStorage. Для LLM-драфта из 10 блоков это 1 + 20 + N_links ≈ 26+ полных сериализаций хранилища за одну транзакцию (и столько же ререндеров подписчиков). Нарушение документированной практики: несколько связанных изменений состояния должны применяться атомарно одним `set` (Zustand guide: batch updates), а не серией.
- **Как исправить:** собрать готовый `Project` и добавить одним действием (новое действие `addProject(project: Project)` или переиспользовать `importProject` + `openProject`):
  ```ts
  const blocks = draft.blocks.map((b, i) => ({ id: uid(), type: b.type, title: b.title, description: b.description, position: { x: 80 + (i % 3) * 300, y: 80 + Math.floor(i / 3) * 230 } }));
  const idByIndex = blocks.map((b) => b.id);
  const links = draft.links.map((l) => ({ id: uid(), from: idByIndex[l.from], to: idByIndex[l.to] }));
  const id = importProject({ id: uid(), name: name.trim() || 'Новый проект', goal: idea.trim(), platform, blocks, links, createdAt: Date.now(), updatedAt: Date.now() });
  openProject(id);
  ```

### [P2] Fallback копирования на deprecated `document.execCommand`

- **Где:** `src/components/PromptModal.tsx:40-53`
- **Как сейчас:**
  ```ts
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    // ...
    document.execCommand('copy');
  }
  ```
- **Нарушение:** MDN (источник 9): `execCommand` — «Deprecated: Avoid using this feature in new projects… not implemented consistently or fully by user agents»; замена — Clipboard API, который уже используется основным путём. Fallback в текущем виде срабатывает и на отказ в разрешении (где execCommand тоже не поможет), и в небезопасном контексте; `ta.select()` без `ta.focus()` ненадёжен в Safari; результат `execCommand` не проверяется, «Скопировано» показывается даже при неудаче.
- **Как исправить:**
  ```ts
  async function handleCopy() {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
        return;
      } catch { /* нет разрешения — падаем в select-вариант */ }
    }
    const ta = document.querySelector<HTMLTextAreaElement>('textarea[readonly]');
    ta?.select();   // основное поле PromptModal уже readOnly — дать пользователю скопировать вручную
  }
  ```
  Т.е. вместо execCommand — выделять существующее readonly-textarea и подсказывать Ctrl+C.

### [P2] Нестабильные inline-обработчики React Flow и `useMemo` для функции

- **Где:** `src/components/Canvas.tsx:148-149` (inline стрелки), `src/components/Canvas.tsx:117-125` (`useMemo` для обработчика)
- **Как сейчас:**
  ```tsx
  onNodesDelete={(ns) => ns.forEach((n) => removeBlock(projectId, n.id))}
  onEdgesDelete={(es) => es.forEach((e) => removeLink(projectId, e.id))}
  // и:
  const dropHandler = useMemo(() => (e: React.DragEvent) => { ... }, [addAt]);
  ```
- **Нарушение:** документация React Flow (источник 5): «Use `useCallback` for handler props so React doesn't generate fresh function references each render». Остальные обработчики в файле обёрнуты в `useCallback` (хорошо), а эти два — нет; `dropHandler` — функция в `useMemo`, идиоматичнее `useCallback`.
- **Как исправить:**
  ```ts
  const onNodesDelete = useCallback((ns: Node[]) => ns.forEach((n) => removeBlock(projectId, n.id)), [projectId, removeBlock]);
  const onEdgesDelete = useCallback((es: Edge[]) => es.forEach((e) => removeLink(projectId, e.id)), [projectId, removeLink]);
  const dropHandler = useCallback((e: React.DragEvent) => { ... }, [addAt]);
  ```

### [P3] Нет favicon (404 в консоли) и `meta description`

- **Где:** `index.html:3-7`
- **Как сейчас:**
  ```html
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ArchCanvas — собери идею, получи промпт</title>
  ```
- **Нарушение:** ни одной `<link rel="icon">` — браузер запрашивает `/favicon.ico` и получает 404; нет `<meta name="description">` (базовое SEO/OG для расшаривания ссылки); нет `<meta name="color-scheme">` (светлая тема задана жёстко — стоит объявить явно).
- **Как исправить:**
  ```html
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta name="description" content="Собери идею программы из простых блоков и получи детальный промпт для нейронки." />
  <meta name="color-scheme" content="light" />
  ```

### [P3] Базовые стили вне `@layer`, цвета мимо `@theme`

- **Где:** `src/index.css:1,9-32`
- **Как сейчас:**
  ```css
  @import "tailwindcss";
  body { margin: 0; font-family: ui-sans-serif, ...; background: #fafafa; color: #18181b; }
  /* точки-коннекторы */
  .react-flow__handle { width: 10px; ... background: #a1a1aa; }
  ```
- **Нарушение:** в Tailwind v4 CSS-first рекомендация — токены в `@theme`, а переопределения базовых стилей — в `@layer base` (источник 8). Сейчас хардкоды `#fafafa`/`#18181b` дублируют токены `zinc-50`/`zinc-900`, а неслойные правила `.react-flow__handle` побеждают слоистые утилиты по каскаду (unlayered > layered) — намеренно или нет, поведение хрупкое.
- **Как исправить:**
  ```css
  @import "tailwindcss";

  @theme {
    --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }

  @layer base {
    html, body, #root { height: 100%; }
    body { margin: 0; font-family: var(--font-sans); -webkit-font-smoothing: antialiased; background: var(--color-zinc-50); color: var(--color-zinc-900); }
  }

  @layer components {
    .react-flow__handle { width: 10px; height: 10px; border: 2px solid #fff; background: var(--color-zinc-400); }
  }
  ```

### [P3] Мёртвый код: `wrapperRef` ни на что не влияет

- **Где:** `src/components/Canvas.tsx:116` (объявление), `131` (привязка)
- **Как сейчас:**
  ```ts
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  // ...
  <div ref={wrapperRef} className="relative min-w-0 flex-1" onDragOver={...} onDrop={dropHandler}>
  ```
- **Нарушение:** ref создаётся и привязывается, но нигде не читается (`noUnusedLocals` его не ловит, потому что переменная «используется» в JSX). Мёртвый код затрудняет понимание (читатель ищет, зачем нужен контейнер).
- **Как исправить:** удалить `wrapperRef` (или использовать, если планировалось позиционирование drop-зоны).

### [P3] `moveBlock` не обновляет `updatedAt` — несогласованность с остальными действиями

- **Где:** `src/store.ts:134-140` (сравнить с `src/store.ts:43`, `121`, `139-140`)
- **Как сейчас:**
  ```ts
  moveBlock: (projectId, blockId, position) =>
    set((s) => {
      // ...
      return { projects: { ...s.projects, [projectId]: { ...p, blocks } } };   // без touch()
    }),
  ```
- **Нарушение:** все мутирующие действия проекта вызывают `touch()` (`updatedAt: Date.now()`), а `moveBlock` — нет: перетащив блоки, пользователь увидит в списке проектов устаревшее «изменён …». Если это сознательно (перетаскивание ≠ редактирование), это стоит зафиксировать комментарием.
- **Как исправить:**
  ```ts
  return { projects: { ...s.projects, [projectId]: touch({ ...p, blocks }) } };
  ```
  (либо комментарий `// осознанно не трогаем updatedAt`).

### [P3] tsconfig: нет `noUncheckedIndexedAccess` и `verbatimModuleSyntax`

- **Где:** `tsconfig.json:2-19`
- **Как сейчас:** `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` — есть; `noUncheckedIndexedAccess` и `verbatimModuleSyntax` — нет.
- **Нарушение:** для strict-проекта 2026 рекомендованы `noUncheckedIndexedAccess` (ловит `Record`-обращения вида `s.projects[s.openProjectId]` без `undefined` — таких мест в коде много: `store.ts`, `Home.tsx:56-66`) и `verbatimModuleSyntax` (гарантирует корректное разделение type/value импортов при bundler-resolution; проект уже использует `type`-импорты — флаг лишь закрепит практику).
- **Как исправить:**
  ```json
  "noUncheckedIndexedAccess": true,
  "verbatimModuleSyntax": true
  ```
  и устранить новые ошибки (в основном `?.`/`??` после индексных обращений).

### [P3] Тестовый fixture дублирует содержимое демо-проекта

- **Где:** `src/lib/compiler.test.ts:5-23` vs `src/lib/demo.ts:15-87`
- **Как сейчас:** тестовый `fixtureProject()` повторяет сюжет и тексты демо («Уроки и ИИ-отчёт», «Загрузка уроков», «ИИ-аналитик»…), но с собственными значениями.
- **Нарушение:** два параллельных набора одних и тех же данных без единого источника: правка демо не синхронизируется с тестом (и наоборот), плюс упущен бесплатный интеграционный тест «демо компилируется в осмысленный промпт».
- **Как исправить:** либо выделить общий `makeFixtureProject()` в `src/lib/fixtures.ts` (тест — детерминированный `uid`), либо добавить в тест-набор:
  ```ts
  it('демо-проект компилируется без ошибок и содержит ключевые секции', () => {
    const prompt = compilePrompt(makeDemoProject(), 'full');
    expect(prompt).toContain('## Что делает программа');
    expect(prompt).toContain('ИИ-аналитик');
  });
  ```

### [P3] Иконочные кнопки: `title` вместо `aria-label`

- **Где:** `src/components/Home.tsx:252-271` («Экспорт .json», «Удалить проект»), `src/components/Home.tsx:112-116` (точка-индикатор ключа), `src/components/Editor.tsx:33-40,72-74,78-80` («←», шестерёнка, экспорт)
- **Как сейчас:**
  ```tsx
  <button type="button" title="Экспорт .json" ...><DownloadSimple size={14} /></button>
  <span className="h-2 w-2 rounded-full bg-emerald-500" title="Ключ настроен" />
  ```
- **Нарушение:** `title` даёт всплывающую подсказку, но не является надёжным доступным именем (не читается рядом скринридеров на тач-устройствах, не показывается клавиатурным пользователям). WCAG 2.5.3 / ARIA: для icon-only кнопок — `aria-label`.
- **Как исправить:**
  ```tsx
  <button type="button" aria-label="Экспорт проекта в JSON" title="Экспорт .json" ...>
  <span role="img" aria-label={llm.apiKey ? 'Ключ настроен' : 'Ключ не настроен'} className="..." />
  ```

### [P3] Сообщения об ошибках не анонсируются (`aria-live`)

- **Где:** `src/components/Home.tsx:183-187`, `src/components/PromptModal.tsx:89-93`
- **Как сейчас:**
  ```tsx
  {error && (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {error}
    </div>
  )}
  ```
- **Нарушение:** блок ошибки появляется динамически, но без `role="alert"`/`aria-live="assertive"` скринридер его не объявляет (WCAG 4.1.3 Status Messages).
- **Как исправить:**
  ```tsx
  {error && (
    <div role="alert" className="rounded-lg ...">{error}</div>
  )}
  ```

### [P3] Vitest: `include` без `*.test.tsx`, `environment: 'node'` без jsdom-заготовки

- **Где:** `vite.config.ts:7-10`
- **Как сейчас:**
  ```ts
  test: { environment: 'node', include: ['src/**/*.test.ts'] }
  ```
- **Нарушение:** как только появятся тесты компонентов (а после находок 8/18 они нужны — хотя бы smoke-тест `Home`), конфиг придётся менять: `include` не матчит `.test.tsx`, а `node`-окружение не рендерит React. Правильнее зафиксировать готовность сейчас.
- **Как исправить:**
  ```ts
  test: {
    environment: 'happy-dom',        // npm i -D happy-dom
    include: ['src/**/*.test.{ts,tsx}'],
  }
  ```
  (чистые тесты компилятора продолжат работать в happy-dom без изменений).

### [P3] Barrel-импорт `@phosphor-icons/react` замедляет dev-сервер (в prod tree-shaking ок)

- **Где:** `src/components/icons.tsx:1-14`, `src/components/Home.tsx:1`, `src/components/Editor.tsx:1`, `src/components/PromptModal.tsx:1`, `src/components/ProjectSettingsModal.tsx:1`, `src/components/LlmSettingsModal.tsx:1`
- **Как сейчас:**
  ```ts
  import { AppWindow, Database, /* ...11 штук */ } from '@phosphor-icons/react';
  ```
- **Нарушение:** измерение артефакта показало: именованные импорты tree-shake'нуты — неиспользуемых иконок в 540 kB бандле нет, prod-размер иконок не проблема. Официальный README (источник 10) предупреждает о другом: главный модуль может заставить бандлер «eagerly transpile all 9,000+ modules exported by the package» в **dev** — старт `vite dev` и HMR заметно тяжелее. Рекомендуемый путь при заметных тормозах — точечные импорты.
- **Как исправить (если dev-старт стал медленным):**
  ```ts
  import { DatabaseIcon } from '@phosphor-icons/react/dist/csr/Database';
  ```
  Либо оставить как есть, пока dev-запуск быстрый (пакет маленький по числу используемых иконок — ~20), и держать весь иконочный импорт централизованно в `icons.tsx` (сейчас так и сделано — хорошо).

---

## Проверено — нарушений не найдено

- **Типизация нод React Flow 12:** `Node<{ block: Block }, 'block'>` + `NodeProps<BlockFlowNode>` (`src/components/BlockNode.tsx:6-8`) — соответствует актуальному API v12; `nodeTypes` объявлены вне компонента (`src/components/Canvas.tsx:24`) — рекомендуемый паттерн.
- **Discriminated union для `Block`:** не требуется — поля одинаковы для всех типов, различие только в `type`; границы ввода (импорт, LLM) валидируют `type` по whitelist (`io.ts:33-34`, `llm.ts:63,103`).
- **Tailwind v4 и динамические классы:** классы типов блоков — полные статические строки в `types.ts` (комментарий это явно фиксирует), `@tailwindcss/vite` подключён, конфиг не нужен — соответствует подходу v4 (источник 8).
- **Селекторы zustand:** в основном атомарные и без создания новых объектов на каждый вызов (`App.tsx:6-7`, `Editor.tsx:16-20`); `Inspector.tsx:8-11` возвращает найденный объект блока (стабильная ссылка) — приемлемо. `useShallow` не требуется нигде: нет селекторов, собирающих новый объект/массив.
- **Экранирование/инъекции:** `dangerouslySetInnerHTML` отсутствует; тексты LLM и импорта попадают в React-дерево через JSX (автоэкранирование) и в экспортируемые файлы через `Blob` — XSS-вектор через ответ LLM в канву отсутствует; строки из LLM дополнительно режутся по длине (`llm.ts:104-105`).
- **Действия store:** чистые `set`-колбэки, мутаций стейта нет (`delete` на поверхностной копии в `deleteProject` — корректно); side-effect `uid()` вне `set` — приемлемо.
- **Мутабельность persist:** `partialize` исключает UI-состояние (`featureMode`, `selectedBlockId`) — правильно.

---

## Чеклист исправлений

Порядок — по приоритету; внутри приоритета — от меньшего номера находки.

**P0 — потеря данных и живые баги**
1. [F1] Возвращать `label` связи в `normalizeProject` + round-trip тест (`io.ts:50-56`).
2. [F2] Убрать хак `PLATFORMS.some(...)` из выбора `id`; добавить дедупликацию `b.id` (`io.ts:64`, `io.ts:29-47`).
3. [F3] Маппинг индексов связей после фильтрации блоков в `draftFromIdea` + тест (`llm.ts:101-125`).
4. [F4] Заменить full-rebuild `setNodes`-эффект на точечную синхронизацию; вынести селекцию из цикла (`Canvas.tsx:56-66`).

**P1 — архитектура, безопасность, тулинг**
5. [F5] Добавить `version: 1` + `migrate` в persist (`store.ts:182-189`).
6. [F6] Задокументировать риск ключа в localStorage; CSP; `Authorization` только при непустом ключе; рассмотреть sessionStorage для `llm` (`store.ts:184-188`, `llm.ts:10`, `README.md`).
7. [F7] `AbortController` + 60s таймаут + различение 429/401/5xx в `chat()`; отмена при закрытии модалки (`llm.ts:4-33`, `PromptModal.tsx`, `Home.tsx`).
8. [F8] Подключить `react-error-boundary` вокруг `App`; при hydrate — `normalizeProject` (`main.tsx`, `store.ts`).
9. [F9] Обернуть `BlockNode` в `memo` (`BlockNode.tsx:8`).
10. [F10] Добавить тесты: `io.test.ts` (round-trip/мусор/дубликаты), `llm.test.ts` (fenced JSON/сломанный JSON/сдвиг индексов/429), `store.test.ts` (addBlock/removeBlock-каскад/addLink-дедуп/applyFeature).
11. [F11] ESLint 9 flat config + Prettier + `engines: { "node": ">=20.19" }` + скрипты `lint`/`format` (`package.json`, `eslint.config.js`).

**P2**
12. [F12] Убрать `proOptions={{ hideAttribution: true }}` (`Canvas.tsx:151-152`).
13. [F13] Дружелюбная ошибка `JSON.parse`; `Array.isArray` для `blocks`/`links` (`llm.ts:36-45,116`).
14. [F14] Убрать `useEffect(setText)` в `PromptModal` — сброс через `key`/set-in-render (`PromptModal.tsx:15-25`).
15. [F15] Формы модалок инициализировать через `key`/set-in-render вместо эффекта (`ProjectSettingsModal.tsx:25-32`, `LlmSettingsModal.tsx:26-32`).
16. [F16] Свести цвета блоков в `BlockTypeMeta.color` и использовать в MiniMap (`Canvas.tsx:29-36`, `types.ts`).
17. [F17] `manualChunks: { react: [...], flow: [...] }` + опционально `lazy()` для модалок (`vite.config.ts`).
18. [F18] Модалке — `role="dialog"`, `aria-modal`, `aria-labelledby`, фокус-менеджмент (`ui.tsx:42-62`).
19. [F19] Связать все `<label>` с полями через `htmlFor`/`id` (Home, Inspector, обе модалки).
20. [F20] `handleDraft`: собирать Project целиком и добавлять одним действием (`Home.tsx:53-71`).
21. [F21] Убрать `document.execCommand` — выделять readonly-textarea при неудаче clipboard (`PromptModal.tsx:40-53`).
22. [F22] `onNodesDelete`/`onEdgesDelete` в `useCallback`; `dropHandler` на `useCallback` (`Canvas.tsx:117-125,148-149`).

**P3**
23. [F23] favicon + `meta description` + `color-scheme` (`index.html`).
24. [F24] `@layer base/components` и токены `@theme` в `index.css`.
25. [F25] Удалить мёртвый `wrapperRef` (`Canvas.tsx:116`).
26. [F26] `touch()` в `moveBlock` (или комментарий «осознанно») (`store.ts:134-140`).
27. [F27] `noUncheckedIndexedAccess` + `verbatimModuleSyntax` в tsconfig.
28. [F28] Общий fixture демо/тестов или интеграционный тест демо (`compiler.test.ts`, `demo.ts`).
29. [F29] `aria-label` для иконочных кнопок и индикатора ключа.
30. [F30] `role="alert"` на блоках ошибок (Home, PromptModal).
31. [F31] Vitest: `happy-dom` + `include` с `*.test.tsx` (`vite.config.ts:7-10`).
32. [F32] (условное) Точечные импорты Phosphor `dist/csr/*`, если замедлится dev-старт (`icons.tsx` и потребители).

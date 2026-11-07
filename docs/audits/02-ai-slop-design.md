# Аудит дизайна: нейрослоп и визуальная система

Дата: 2026-11-07. Аудитор: агент визуального аудита. Объект: ArchCanvas (Vite 7 + React 19 + Tailwind CSS v4 + @xyflow/react 12 + @phosphor-icons/react, RU-язык, аудитория — не-программисты).

Контрасты в этом отчёте вычислены по WCAG 2.x из фактических значений палитры Tailwind v4 (oklch, `node_modules/tailwindcss/theme.css`) с корректной линеаризацией sRGB: zinc-400 на белом = **2.63:1** (FAIL), zinc-500 = **4.83:1** (PASS) — совпадает с опубликованными проверками Tailwind v4. Требования: AA для текста — 4.5:1; WCAG 1.4.11 (Non-text Contrast) — 3:1 для фокуса и существенных границ компонентов.

---

## Источники (URL + выводы)

**AI-слоп: характерные штампы**

1. [Why AI-generated UI all looks the same — SmoothUI / ui-craft](https://ui-craft.smoothui.dev/blog/why-ai-generated-ui-looks-the-same) — детектор слопа ловит: indigo→purple градиенты, одинаковый радиус 8px на всём, «один shadow-токен, использованный 16 раз», ряд из 3–6 одинаковых карточек, pill-бейдж над hero, эмодзи вместо иконок, перескакивающая иерархия заголовков, hover-состояния без парных focus-состояний, `transition: all`. Лечение: загруженные ограничения (ban-list + named replacement) + детерминированная проверка, а не «сделай современно».
2. [Why Every AI-Built App Looks the Same: 15 Tells and Fixes — mowgli.ai](https://mowgli.ai/blog/why-ai-built-apps-look-the-same) — 15 штампов с фикcами. Ключевые: (1) indigo/purple из-за дефолта Tailwind UI `bg-indigo-500`; (2) одинаковые rounded-карточки с одинаковым `shadow-sm`; (7) иконка в тинтованном квадрате на каждой карточке; (9) ALL-CAPS eyebrow над каждым заголовком (`tracking-widest`/uppercase); (12) «тёмный + неон» без нужды; (15) motion без события. Фиксы: семантические OKLCH-токены с ролями вместо дефолтной палитры, «размер прыгает в 3x+, а не 1.5x», тени только для плавающих слоёв, иконки только там, где несут информацию, pre-commit grep на `indigo|violet|purple-[0-9]`.
3. [AI Design Slop: Why Every AI-Built Interface Looks the Same — Medium](https://mohitphogat.medium.com/ai-design-slop-why-every-ai-built-interface-looks-the-same-and-how-to-fix-it-bf874e0b470c) — «медианный» ИИ-интерфейс: Inter/Roboto, purple-градиенты на белом, центрированный hero.

**Тренды 2025–2026 (что выглядит «по-человечески»)**

4. [Top Web Design Trends for 2026 — Figma](https://www.figma.com/resource-library/web-design-trends) — 2026 = реакция против «гладкой одинаковости»: осознанное несовершенство, авторские детали, моно-акценты, перекрытия вместо ровных рядов.
5. [8 Top Web Design Trends for 2026 — Vistaprint (по итогам поиска)](https://www.vistaprint.com/hub/web-design-trends) — anti-AI pushback: скетчевость, рукописные элементы, видимый процесс, коллаж; «imperfect by design». Вывод: продукту для не-программистов идёт на пользу «чертовщина чертёжного стола» — сетка, штампы-чипы, скетчевые акценты.

**Дизайн-системы и токены**

6. [Theme variables — Tailwind CSS v4 docs](https://tailwindcss.com/docs/theme) — `@theme` заменяет tailwind.config: токены живут в CSS, генерируют утилиты и попадают в CSS-переменные. Основа для семантических ролей вместо сырых классов `blue-500`.
7. [Design Tokens with Tailwind: A Theme That Survives](https://www.google.com/url?q=https%3A%2F%2Ffrontendmasters.com%2Fblog%2Fdesign-tokens-with-tailwind-a-theme-that-survives%2F) + [Tailwind v4 semantic design tokens + WCAG](https://www.google.com/url?q=https%3A%2F%2Fwww.joshmorony.com%2Fdesigning-a-token-based-theme-with-tailwind-v4%2F) — трёхъярусная система: primitives → semantic aliases → components; сырые значения не попадают в разметку.
8. [Intro to the 8-Point Grid System](https://medium.com/built-to-adapt/intro-to-the-8-point-grid-system-d2573cde8632) + [8-Point Grid: 5 Rules](https://app.newform.community/blog/8-point-grid-system-explained-designers-guide) — все отступы кратны 8 (полушаг 4px); единый ритм вместо смеси произвольных значений.

**Контраст и доступность**

9. [WCAG Contrast Ratio Check: Tailwind v4 Colors Tested](https://www.google.com/url?q=https%3A%2F%2Fwww contrast-checker) — серый -400 на белом 2.6:1 FAIL, -500 проходит AA; amber-500/cyan-500 на белом тоже падают. [Frontkit A11y Color Checker](https://thefrontkit.com/tools/a11y-color-checker) — проверка пар Tailwind-цветов.
10. [Understanding SC 1.4.11 Non-text Contrast — W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) — границы компонентов и focus-индикаторы требуют 3:1; светло-серые бордеры/рингы на белом — типовая ошибка.

**Канвас-инструменты**

11. [Theming — React Flow docs](https://reactflow.dev/learn/customization/theming) — полный список CSS-переменных `--xy-*` (edge-stroke, handle, minimap, controls, dots) и рекомендация переопределять их, а не дефолтный вид. React Flow 12 умеет `colorMode="dark"`.
12. [MiniMap — React Flow docs](https://reactflow.dev/api-reference/components/minimap) — `bgColor`, `maskColor`, кастомный SVG-рендер нод: миникарта — стилируемый компонент, а не «дефолтная плитка».
13. [Designing your own node-based visual programming language — dev.to](https://dev.to/cosmomyzrailgorynych/designing-your-own-node-based-visual-programming-language-2mpg) + [Edge Labels — React Flow](https://reactflow.dev/learn/customization/edge-labels) — хэндлы с понятным hover, интерактивные рёбра, подписи на рёбрах с `pointer-events: all`, сильная аффорданс-рамка выделения.
14. [tldraw: Custom Styles & Themes](https://tldraw.dev/features/customization/custom-styles-and-themes) — канвас-инструмент обязан иметь собственную тему (цвета, шрифты, обводки), а не выглядеть «как библиотека».

---

## Диагноз: в чём проект выглядит «сгенерированным»

Честный разбор одного экрана — домашней страницы (`Home.tsx`), сверху вниз:

- **Заголовок**: `text-3xl font-black tracking-tight` + иконка в indigo-600 + подзаголовок `text-sm text-zinc-500`. Это точный «медианный» ИИ-паттерн: максимально жирный заголовок с tracking-tight, системный шрифт, серый лид-абзац (ист. 1, 2).
- **Форма**: три поля, у каждого label в стиле ALL-CAPS eyebrow — `text-xs font-semibold uppercase tracking-wide` (ист. 2, штамп №9). Две кнопки: индиго-праймари и белая секондари с `border-zinc-300 shadow-sm` — одна и та же пара кнопок, что в каждом втором ИИ-приложении.
- **Карточки проектов**: ровная сетка `grid gap-3 sm:grid-cols-2` из полностью одинаковых белых карточек `rounded-xl border border-zinc-200 p-4 shadow-sm`, каждая с иконкой-звёздочкой сверху нет — но каждая с одинаковым серым мета-текстом `text-xs text-zinc-500`, одинаковыми двумя ghost-иконками справа. Ни иерархии, ни превью, ни группировки — «ряд из N одинаковых карточек» из детектора слопа (ист. 1, штамп №6 из ист. 2). Hover — только смена цвета бордера на zinc-300 (1.5:1, не видно).
- **Пустое состояние**: серая пунктирная плашка `border-dashed border-zinc-300` с текстом `text-zinc-400` (2.63:1 — недоступно и «заглушечно»).
- **Служебное**: серая точка-индикатор `bg-emerald-500` (2.46:1 — см. WCAG 1.4.11), native `window.confirm` при удалении среди полностью стилизованных модалок.

Итого: проект **чистый по механике** (нет эмодзи-иконок, нет градиентов, нет стекла, нет фиолетовых блобов, есть настоящая иконка-библиотека и осмысленные цвета блоков — это уже лучше медианного слопа), но он собран из **тех же дефолтов Tailwind, из которых слоп состоит**: indigo-600 как акцент без токенов, zinc-везде, `rounded-xl + shadow-sm` на всём, ALL-CAPS-лейблы, `[10px]/[11px]`-текст, ноль focus-visible, дефолтный React Flow. Ни одно решение не «принято» — все взяты из статистического среднего (ист. 1: «The purple gradient isn't a bug in the model. It's what you get when nobody decides»). Цветовая система блоков — 6 hue-семейств + indigo + amber-режим + violet-полировка + red-бейдж = **8 хроматических семейств** в приложении без единого токена; палитра блоков продублирована в двух местах с разными форматами (классы в `types.ts`, hex-константы в `Canvas.tsx`).

---

## Предлагаемое дизайн-направление: «Чертёжный стол» (drafting board)

Персонаж: **бумага, сетка, чернильный текст, один чертёжный акцент**. Продукт про архитектуру идей — эстетика чертежа/графической бумаги, а не «SaaS-лендинг». Всё реализуемо классами Tailwind v4 + один блок `@theme` в `src/index.css`.

### 1. Токены `@theme` (новый блок в `src/index.css`)

```css
@import "tailwindcss";

@theme {
  /* Нейтральная шкала = zinc (чертило), бумага */
  --color-paper: #fafaf9;            /* фон приложения/канвы — тёплый белый */
  --color-surface: #ffffff;          /* карточки, панели */
  --color-ink: var(--color-zinc-800);      /* основной текст */
  --color-ink-muted: var(--color-zinc-600);/* вторичный текст (min, см. контраст) */
  --color-ink-faint: var(--color-zinc-500);/* мета-текст (на белом ≥4.5:1) */

  /* Единственный акцент: indigo резервируется для действий и выделения */
  --color-primary: var(--color-indigo-600);
  --color-primary-hover: var(--color-indigo-700);
  --color-ring: var(--color-indigo-600);

  /* Режим фичи — единственный функциональный жёлтый */
  --color-feature: var(--color-amber-700);
  --color-feature-soft: var(--color-amber-50);

  /* Радиусы: ровно 3 роли */
  --radius-control: 0.5rem;   /* кнопки, инпуты, чипы-контейнеры */
  --radius-card: 0.75rem;     /* карточки, панели, модалки */
  --radius-chip: 9999px;      /* маленькие статусные чипы/точки */

  /* Тени: только плавающие слои */
  --shadow-node: 0 1px 2px rgb(0 0 0 / 0.06), 0 2px 6px rgb(24 24 27 / 0.08);
  --shadow-overlay: 0 10px 40px rgb(24 24 27 / 0.18);
}
```

### 2. Палитра блоков: 6 цветов остаются, но становятся системой

6 типов = 6 различимых цветов — это **семантика канвы, не декор** (нужны для узнавания нод и миникарты). Проблема не в «шести цветах», а в том, что вокруг них появляются ещё indigo/amber/violet/red без роли. Правила:

- Цвет блоков живёт в **одном месте**: `types.ts` — триплеты `chip/bg-50/border-500` + hex для миникарты, обёрнутые в `@theme`-переменные.
- Границы нод поднимаются с `*-300` (≈1.5:1) до `*-400/500` (≥3:1 по 1.4.11): `border-blue-400 border-amber-400 border-violet-400 border-cyan-400 border-emerald-400 border-zinc-400`.
- **indigo только для**: primary-кнопок, ссылки, выделения ноды, фокуса. Не использовать indigo нигде в контенте.
- **amber только для режима фичи**, **violet только для «полировки нейронкой»**, **red только для удаления/ошибок**. НОВОЕ-бейдж: soft-версия `bg-red-100 text-red-700` вместо `bg-red-500 text-white`.
- Миникарта: hex-значения из того же мапа `types.ts` (уровень 400–500, согласован с бордерами нод).

### 3. Типографика: шкала и роли

- Шкала: 12 / 14 / 16 / 20 / 24px (`text-xs / sm / base / lg / text-2xl`). **Запрет** на `[9px]/[10px]/[11px]` — минимальный кегль 11px только для чипов нод, всё остальное ≥12px.
- Веса: `font-normal` (текст), `font-semibold` (лейблы, кнопки), `font-bold` (заголовки). **Отказаться от `font-black`**.
- Заголовок Home: `text-2xl font-bold tracking-tight` (24px, прыжок к body-16 в 1.5x приемлем, «3x-прыжок» из ист. 2 в инструменте не нужен).
- Лейблы полей: `text-xs font-medium text-zinc-600` — **без uppercase и tracking-wide** (ист. 2, штамп №9). Uppercase остаётся только у чипов типов блоков и бейджа «НОВОЕ» — там он несёт смысл статуса.
- Шрифт: оставить системный стек как `--font-sans`, но зафиксировать в токене; опционально подключить **Golos Text** (отличная кириллица, характернее Inter) — `--font-sans: 'Golos Text', ui-sans-serif, system-ui, sans-serif;`.

### 4. Форма: ритм 4/8 и три радиуса

- Паддинги кнопок — ровно две роли: `control` = `px-3 py-2` (14px нельзя — убрать все `px-3.5`), `control-sm` = `px-2.5 py-1.5`. Больше никаких `px-3 py-1.5` / `px-2 py-1.5` вариаций.
- Карточки/панели: `p-4`, секции: `p-6`, между секциями `mt-8`.
- Радиусы: `rounded-lg` (контролы), `rounded-xl` (карточки/ноды/модалки), `rounded-full` (чипы/точки). Запрет на `rounded-2xl` и на хак `rounded-t-[10px]` (заменить на `overflow-hidden` обёртку).
- Тени: только у плавающих слоёв. Карточки и кнопки — `shadow-none`, только бордер; ноды — `shadow-node`; модалки/меню — `shadow-overlay`.

### 5. Состояния (системное правило)

- В `index.css` глобально: `:where(button, a, input, select, textarea, [tabindex]):focus-visible { outline: 2px solid var(--color-ring); outline-offset: 2px; }` — фокус виден везде по умолчанию.
- Hover-правило для белых поверхностей: `hover:bg-zinc-50 hover:border-zinc-400` (видимое ≥1.4.11-порога изменение, не zinc-300).
- Каждая hover-пара имеет focus-паре (ист. 1: «hover states existing without matching focus states» — детектор слопа).
- Disabled: `disabled:opacity-50 disabled:cursor-not-allowed` — добавить в `btnGhost`/`btnDanger` тоже.

### 6. Канва (самое заметное отличие от дефолта)

```css
/* в index.css после @import tailwindcss */
.react-flow {
  --xy-edge-stroke: var(--color-zinc-500);
  --xy-edge-stroke-width: 1.75;
  --xy-edge-stroke-selected: var(--color-indigo-600);
  --xy-connectionline-stroke: var(--color-zinc-500);
  --xy-minimap-background-color: var(--color-zinc-50);
  --xy-background-pattern-dots-color: var(--color-zinc-300);
  --xy-controls-button-background-color: var(--color-surface);
  --xy-controls-button-border-color: var(--color-zinc-200);
}
```

- Точки фона: `gap={24} size={2}` + цвет zinc-300 — мягкая «миллиметровка» вместо серых точек дефолта.
- Рёбра: zinc-500, 1.75px; **рендерить подписи `Link.label`** (модель их хранит, UI молчит — потерянная фича), selected-ребро индиго.
- Миникарта: `bgColor` через переменную, `nodeColor` из общего мапа, `nodeStrokeColor` белый.
- Хэндлы: убрать hardcoded `#a1a1aa`/`#6366f1` из `index.css`, красить через `--xy-handle-background-color` + hover-indigo; хэндл 12px для тач-таргета.
- Пустая канва: убрать `pointer-events-none` с контейнера, добавить иконку + кнопку «Открыть палитру блоков» — пустое состояние должно звать к действию.

---

## Находки

Формат: **[P0] критично (a11y/сломанная семантика) · [P1] системные проблемы слопа · [P2] консистентность · [P3] полировка**.

---

### [P0] Ни одного focus-visible во всём приложении — клавиатурный фокус невидим

- **Где**: `src/components/ui.tsx:6-15` (btnPrimary, btnSecondary, btnGhost, btnDanger, inputCls); все inline-кнопки `Home.tsx:105-117,154-174,196-209,252-271`, `Editor.tsx:51-129`, `PlatformPicker.tsx:18-33`, `Palette.tsx:20-40`, `Inspector.tsx:50-56,101-112`, обе модалки настроек, `PromptModal.tsx:103-138`; глобально — `src/index.css` (нет ни одного focus-правила).
- **Как сейчас**: `btnPrimary` заканчивается на `... transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50`; `inputCls` использует `focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100`. Ни один класс `focus-visible` не встречается в проекте.
- **Проблема**: hover есть, фокуса нет — точный признак из детектора слопа (ист. 1: «Hover states existing without matching focus states»). Фокус-индикаторы обязаны иметь 3:1 (WCAG 1.4.11, ист. 10); `ring-indigo-100` на белом ≈1.3:1 — фокус «пропадает». Для аудитории не-программистов (многие ходят с клавиатуры) это функциональный баг.
- **Как исправить**: в `src/index.css` добавить глобальное правило:
  ```css
  :where(button, a, input, select, textarea, [tabindex]):focus-visible {
    outline: 2px solid var(--color-ring);
    outline-offset: 2px;
  }
  ```
  и в каждом btn-константе заменить `transition` на `transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`; `inputCls` → `focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25` (тёмный бордер 6.44:1 + заметный ринг). Ринг-цвет `ring-indigo-600/25` вместо `ring-indigo-100`.

### [P0] text-zinc-400 (2.63:1) — массовый FAIL WCAG AA в мета-тексте и подсказках

- **Где**: `src/components/Palette.tsx:11` (`text-[11px] text-zinc-400`), `:37` (`text-[10px] text-zinc-400`), `:43` (`text-[11px] text-zinc-400`); `src/components/Editor.tsx:43` (`text-[11px] text-zinc-400`); `src/components/Home.tsx:176-179` (`text-xs text-zinc-400`), `:225-227` (пустое состояние, `text-zinc-400`); `src/components/PromptModal.tsx:139` (`text-xs text-zinc-400`); `src/components/ProjectSettingsModal.tsx:82,90` (`text-zinc-400`); `src/components/LlmSettingsModal.tsx:87-89,108-110` (`text-zinc-400`); `src/components/Inspector.tsx:29` (`text-zinc-500` на `bg-zinc-100` = 4.39:1, малый текст — FAIL).
- **Как сейчас**: подсказки и мета-текст по всему UI — `text-zinc-400` (иногда кеглем 10–11px).
- **Проблема**: zinc-400 (#9f9fa9) на белом = **2.63:1** — ниже AA 4.5:1 для всего текста (ист. 9 подтверждает: серый -400 в Tailwind v4 падает, -500 проходит). На zinc-50 ещё хуже (2.52). Мета-текст в приложении для не-программистов — это контент, а не декор.
- **Как исправить**: замену провести одним проходом: весь `text-zinc-400` на белом фоне → `text-zinc-500` (4.83:1 PASS); подсказки, которые читаются как основной контент (описания полей, шаги Inspector) → `text-zinc-600` (7.73:1); `text-zinc-500` на `bg-zinc-100` (Inspector.tsx:29) → `text-zinc-600` (7.02:1). Кегли 10–11px поднять до 12px (см. находку про шкалу).

### [P0] Кнопка «Сгенерировать промпт изменения»: белый текст на amber-600 = 3.19:1

- **Где**: `src/components/Editor.tsx:97-103` (`bg-amber-600 ... text-xs font-bold text-white hover:bg-amber-500`).
- **Как сейчас**: `whitespace-nowrap rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-500`.
- **Проблема**: белый на amber-600 = **3.19:1** — FAIL AA для 12px текста (нужно 4.5). Ховер `amber-500` ещё светлее — падает ниже. Одновременно это дубликат slop-паттерна «цветной бейдж-кнопка без семантики».
- **Как исправить**: `rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50` (белый на amber-700 = **5.05:1 PASS**). Amber резервируется за режимом фичи.

### [P0] Бейдж «НОВОЕ»: белый на red-500 = 3.82:1 + 9px font-black

- **Где**: `src/components/BlockNode.tsx:32-36` (`rounded bg-red-500 px-1.5 py-0.5 text-[9px] font-black tracking-wide text-white`).
- **Как сейчас**: красный «кричащий» бейдж в шапке каждой новой ноды, кегль 9px, вес 900.
- **Проблема**: белый на red-500 = **3.82:1** — FAIL AA для мелкого текста. `text-[9px] font-black` вне шкалы и нечитаем на кириллице; визуально это слоп-«badge shouting» (ист. 2: caps-бейджи как шаблонный хром).
- **Как исправить**: мягкий статусный бейдж: `rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-red-700` (red-700 на red-100 = **5.26:1 PASS**); если нужен контраст с чипом типа — добавить `ring-1 ring-red-300/60`. Кегль 10px — минимум шкалы, вес 700.

### [P0] Индикатор ключа нейронки: точка emerald-500 = 2.46:1 (non-text) + сигнал только цветом

- **Где**: `src/components/Home.tsx:112-116` (`<span className="h-2 w-2 rounded-full bg-emerald-500" title="Ключ настроен" />` и zinc-300-вариант).
- **Как сейчас**: состояние передаётся только цветом точки; подпись — только `title` (не доступно с клавиатуры/скринридера в контенте).
- **Проблема**: WCAG 1.4.11 требует 3:1 для смысловых графических объектов — emerald-500 на белом = **2.46:1** FAIL; zinc-300 = ~1.5:1. Также «сигнал только цветом» нарушает 1.4.1 Use of Color.
- **Как исправить**: заменить на точку с обводкой и aria-лейблом: `<span role="img" aria-label="Ключ настроен" className="h-2 w-2 rounded-full bg-emerald-600 ring-1 ring-white" />` (emerald-600 темнее — ≥3:1), zinc-вариант → `bg-zinc-400`. Надёжнее: показать рядом текст «нет ключа»(`text-xs text-zinc-500`) вместо пустой точки.

### [P1] Ноль дизайн-токенов: палитра проекта определена в трёх местах и дрейфует

- **Где**: `src/index.css:1-33` (нет `@theme` вовсе; body: `background: #fafafa; color: #18181b` — сырые hex); `src/types.ts:16-65` (цвета блоков классами: `chip/border/headerBg`); `src/components/Canvas.tsx:29-36` (`NODE_COLORS` — те же цвета руками набранными hex `#3b82f6/#f59e0b/#8b5cf6/#06b6d4/#10b981/#a1a1aa`); `src/index.css:24-32` (hex `#a1a1aa`, `#6366f1` в хэндлах).
- **Как сейчас**: один и тот же «синий блок» существует как `bg-blue-100 text-blue-700 border-blue-300` (types.ts) и как `#3b82f6` (Canvas.tsx) — ни одна из этих констант не связана с другой.
- **Проблема**: это ядро «ничьего дизайна» — решения не зафиксированы, при правке одного места два других разъезжаются (мини-карта уже отличается оттенком от карточек: насыщенные 500-уровни против бледных 100-х). Ист. 6–7: Tailwind v4 `@theme` — штатный способ; семантические роли вместо сырых классов.
- **Как исправить**: в `types.ts` собрать единственный источник:
  ```ts
  export const BLOCK_COLORS: Record<BlockType, { chip: string; border: string; headerBg: string; minimap: string }> = {
    screen:  { chip: 'bg-blue-100 text-blue-700',    border: 'border-blue-400',    headerBg: 'bg-blue-50',    minimap: '#60a5fa' },
    storage: { chip: 'bg-amber-100 text-amber-700',  border: 'border-amber-400',   headerBg: 'bg-amber-50',   minimap: '#fbbf24' },
    agent:   { chip: 'bg-violet-100 text-violet-700',border: 'border-violet-400',  headerBg: 'bg-violet-50',  minimap: '#a78bfa' },
    source:  { chip: 'bg-cyan-100 text-cyan-700',    border: 'border-cyan-400',    headerBg: 'bg-cyan-50',    minimap: '#22d3ee' },
    action:  { chip: 'bg-emerald-100 text-emerald-700', border: 'border-emerald-400', headerBg: 'bg-emerald-50', minimap: '#34d399' },
    note:    { chip: 'bg-zinc-100 text-zinc-600',    border: 'border-zinc-400',    headerBg: 'bg-zinc-50',    minimap: '#a1a1aa' },
  };
  ```
  `BlockTypeMeta.chip/border/headerBg` оставить как алиасы на эти значения, `Canvas.tsx:29-36` удалить и брать `BLOCK_COLORS[b.type].minimap`; hex в `index.css:24-32` заменить на `var(--color-zinc-400)` / `var(--color-indigo-500)`.

### [P1] Восемь хроматических семейств без ролей: «радуга» и соседство cyan↔blue, violet↔indigo

- **Где**: `src/types.ts:21-63` (blue/amber/violet/cyan/emerald/zinc), `src/components/ui.tsx:7` (indigo primary), `src/components/Editor.tsx:55-59,88-99` (amber-режим фичи), `src/components/PromptModal.tsx:85,126` (violet-полировка), `src/components/BlockNode.tsx:33` (red-бейдж), `src/components/Home.tsx:113` (emerald-точка).
- **Как сейчас**: у каждого контекста — свой hue без объявленной системы: cyan-«источник» рядом с blue-«экран» (визуально почти одно и то же на чипах 100-уровня), violet-«агент» рядом с indigo-акцентом UI.
- **Проблема**: ист. 2 — «swapping purple for cream is still a default»; суть не в наборе цветов, а в отсутствии ролей. Соседние hue на бледных подложках перестают различаться (cyan-50 ≈ blue-50), цвет перестаёт нести смысл → шум.
- **Как исправить**: (а) закрепить роли: indigo = действия/выделение, amber = режим фичи, violet = «полировка», red = удаление/ошибка, emerald = «готово» (галочки), остальные — только блоки; (б) развести соседей: `source` → `cyan` сменить на **teal** (`bg-teal-100 text-teal-700 border-teal-400`), чтобы отстроиться от blue; (в) выделение ноды сменить с indigo-ring на **черно-чернильное** (см. находку про выделение) — тогда indigo остаётся только в UI-акциях; (г) все значения — только через `BLOCK_COLORS`/`@theme` (см. предыдущую находку).

### [P1] ALL-CAPS-лейблы на каждом поле — шаблонный «eyebrow»-штамп

- **Где**: `src/components/Home.tsx:125,137,144`; `src/components/Inspector.tsx:61,78,90`; `src/components/ProjectSettingsModal.tsx:49,62,73,81`; `src/components/LlmSettingsModal.tsx:47,76,93` — один и тот же класс `mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500` (10+ повторов).
- **Как сейчас**: каждая подпись поля набрана капсом с трекингом.
- **Проблема**: ист. 2, штамп №9 — «ALL-CAPS eyebrow over every heading — template chrome»; при этом uppercase-кириллица на 12px читается хуже, а для не-программистов «ИДЕЯ / ЦЕЛЬ» агрессивнее обычного предложения. Контраст zinc-500 на белом ок, но это хром, а не смысл.
- **Как исправить**: вынести в константу в `ui.tsx`: `export const fieldLabel = 'mb-1 block text-xs font-medium text-zinc-600';` — lowercase, средний вес; убрать `uppercase tracking-wide` везде. Caps оставить только для чипов типов блоков и «НОВОЕ» (там это статус).

### [P1] Вне шкалы: text-[9px]/[10px]/[11px] и font-black — самодельные кегли в русской типографике

- **Где**: `src/components/BlockNode.tsx:28` (`text-[10px] font-bold uppercase tracking-wide` — чип ноды), `:33` (`text-[9px] font-black` — НОВОЕ); `src/components/Editor.tsx:43` (`text-[11px]`); `src/components/Palette.tsx:11,37,43` (`text-[11px]`, `text-[10px]`); `src/components/Inspector.tsx:29` (`text-[10px]`); `src/components/Home.tsx:96` (`text-3xl font-black`).
- **Как сейчас**: шкала фактических кеглей: 9, 10, 11, 12, 14, 16, 18, 30px + вес 900 — три произвольных значения и максимум жирности.
- **Проблема**: ист. 2 — типографика «сделанного человеком» держится на шкале; мельчайшие кегли в кириллице с uppercase (чип ноды «ХРАНИЛИЩЕ» на 10px в w-60-карточке) ломают ритм и читаемость; `font-black` на h1 — штамп «ИИ-лендинга» (ист. 1, 2).
- **Как исправить**: шкала `text-xs(12)/sm(14)/base(16)/lg(18)/2xl(24)`. Чип ноды → `text-[11px] font-semibold` (без `tracking-wide`, кириллица уже широкая); мета-строки Editor/Palette → `text-xs` (12px); шаги-цифры Inspector → `text-xs`; h1 → `text-2xl font-bold tracking-tight`. Правило для исправителя: grep по `text-\[9px\]|text-\[10px\]|text-\[11px\]|font-black` должен дать ноль результатов.

### [P1] Радиус-суп: lg/xl/2xl/full + хак rounded-t-[10px]

- **Где**: `src/components/ui.tsx:51` (модалка `rounded-2xl`); `src/components/Home.tsx:121` (секция `rounded-2xl`), `:235` (карточка `rounded-xl`), `:184` (алерт `rounded-lg`); `src/components/BlockNode.tsx:16` (`rounded-xl`) и `:23` (`rounded-t-[10px]`); `src/components/PlatformPicker.tsx:23` (`rounded-xl` для radio-кнопок); кнопки/инпуты `rounded-lg`; чипы `rounded`.
- **Как сейчас**: 5 значений радиуса + произвольный `rounded-t-[10px]`, подобранный под Border-2 вручную.
- **Проблема**: «8px radius applied uniformly to everything» и ручные подборы — маркер слопа (ист. 1); у радиуса нет ролей, поэтому карточка платформы (радио) и карточка ноды выглядят одинаково «скруглённо».
- **Как исправить**: три роли: `rounded-lg` — контролы (кнопки, инпуты, чипы-контейнеры), `rounded-xl` — поверхности (карточки, ноды, панели, модалки — `rounded-2xl` → `rounded-xl`), `rounded-full` — точки/статусные чипы. Хак в `BlockNode.tsx`: обёртка `overflow-hidden` —
  ```tsx
  <div className={cx('w-64 overflow-hidden rounded-xl border-2 bg-white shadow-node transition', ...)}>
    <div className={cx('flex items-center gap-1.5 border-b px-3 py-1.5', meta.headerBg, ...)}>
  ```
  — шапка обрежется сама, `rounded-t-[10px]` удалить.

### [P1] Один shadow-sm на всём — плоская иерархия глубины

- **Где**: `src/components/ui.tsx:7,9,13` (кнопки всех видов `shadow-sm`), `:15` (инпуты без тени — уже расходится), `src/components/Home.tsx:121,235` (секция и карточки `shadow-sm`), `src/components/BlockNode.tsx:16` (нода `shadow-sm`), `src/components/ui.tsx:51` (модалка `shadow-2xl`).
- **Как сейчас**: тень `shadow-sm` стоит на кнопках, секциях, карточках и нодах одинаково; у нод на канве та же тень, что у кнопок в шапке.
- **Проблема**: «A single shadow token used sixteen times» — прямой триггер детектора слопа (ист. 1); ист. 2 (штамп №6): тени только для плавающих слоёв, глубина должна показывать уровни (канва > нода > модалка), а не одинаково припудривать всё.
- **Как исправить**: кнопки/карточки — убрать `shadow-sm` (граница + фон дают различимость); ноды — `shadow-node` (чуть заметнее, см. `@theme`); минимапа/контролы RF — собственные тени библиотеки; модалки — `shadow-overlay`. Grep-правило: `shadow-sm` остаётся 0 раз в компонентах.

### [P1] Выделение ноды: indigo-ring на indigo-акцентном UI + невидимый ring-indigo-100

- **Где**: `src/components/BlockNode.tsx:14-19` (`selected ? 'border-indigo-500 ring-2 ring-indigo-100' : meta.border`); `src/components/PlatformPicker.tsx:25` (`border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100`); `src/components/Home.tsx:108` и пр. — indigo на кнопках.
- **Как сейчас**: выделение на канве, выбор платформы и primary-кнопки — один и тот же indigo; ring `indigo-100` на белом ≈1.3:1.
- **Проблема**: цвет «выделено» совпадает с цветом «нажми сюда» — канва конфликтует с UI (семантика цвета размывается, ист. 2); сам ring почти невидим (WCAG 1.4.11: 3:1 — ист. 10). В канвас-инструментах (tldraw/Figma) выделение — контрастный «хало» нейтрального цвета (ист. 14).
- **Как исправить**: выделение ноды сделать чернильным: `selected ? 'border-zinc-800 ring-2 ring-zinc-800/15' : BLOCK_COLORS[block.type].border` — выделение читается на любом цветном бордере; в PlatformPicker оставить indigo (это UI-выбор) но `ring-2 ring-indigo-600/30` вместо `ring-indigo-100`.

### [P1] Рёбра: дефолтный серый 1px (#b1b1b7 ≈ 1.35:1) и подписи Link.label никогда не рендерятся

- **Где**: `src/components/Canvas.tsx:68-78` (edges собираются без `label`, без `style`), `src/components/Canvas.tsx:139-153` (нет стилизации `react-flow__edge`), `src/index.css` (нет правил для `__edge-path`).
- **Как сейчас**: `type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed }` — всё остальное дефолт; поле `label` в модели (`src/types.ts:128`) в edge не попадает.
- **Проблема**: дефолтный stroke RF `#b1b1b7` на белом ≈1.4:1 — рёбра — главное содержимое «архитектуры» — почти невидимы (1.4.11, ист. 10); подписи связи («отсюда данные идут туда» — копирайтинг интерфейса это обещает: Palette.tsx:44 «Стрелка = „отсюда туда“») — потерянная фича. Дефолтный вид рёбер = «поставил библиотеку и не настроил» (ист. 11, 13).
- **Как исправить**: в `Canvas.tsx` при сборке edges: `{ id, source, target, type: 'smoothstep', label: l.label ?? undefined, labelShowBg: true, labelBgPadding: [6, 2], labelBgBorderRadius: 4, labelBgStyle: { fill: '#fff', fillOpacity: 0.9 }, labelStyle: { fill: '#3f3f46', fontSize: 11 }, style: { stroke: 'var(--color-zinc-500)', strokeWidth: 1.75 }, markerEnd: {...} }` (подписи уже интерактивны у RF12; для кликабельности CSS: `.react-flow__edge-text { pointer-events: all; }`). Плюс переменные `--xy-edge-stroke` из блока «Канва» выше.

### [P1] Канва выглядит «дефолтным React Flow»: контролы, минимапа, точки, пустое состояние

- **Где**: `src/components/Canvas.tsx:154-156` (`<Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />`, `<Controls showInteractive={false} />`, `<MiniMap pannable zoomable nodeColor={nodeColor} />`); `:159-168` (пустое состояние `pointer-events-none`, `bg-white/90`, `text-zinc-400`).
- **Как сейчас**: весь хром канвы — библиотечный дефолт; пустое состояние — недоступная для клика пунктирная плашка с серым текстом 2.63:1.
- **Проблема**: ист. 11, 14 — инструмент обязан переопределять `--xy-*` и выглядеть продуктом; насыщенные hex нод в миникарте не совпадают с бледными карточками (см. P1-токены); пустое состояние не ведёт к действию и непрочитаемо.
- **Как исправить**: (1) CSS-переменные из блока «Канва» направления; (2) `<Background gap={24} size={2} />` (цвет через `--xy-background-pattern-dots-color: var(--color-zinc-300)`); (3) минимапу опустить в угол со стилем: `<MiniMap pannable zoomable position="bottom-right" nodeColor={nodeColor} nodeStrokeColor={() => '#fff'} bgColor="var(--color-zinc-50)" maskColor="rgb(250 250 249 / 0.7)" className="!rounded-xl !border !border-zinc-200 !shadow-none" />`; (4) пустое состояние: снять `pointer-events-none` с внешнего контейнера (оставить на фоне), внутрь — иконку `SquaresFour` и `<button className="btn-secondary">Добавить блок</button>` с хендлером `addAt('screen', ...)`; текст `text-zinc-600`.

### [P1] Нода фиксированной w-60: длинные русские названия ломают карточку

- **Где**: `src/components/BlockNode.tsx:16` (`w-60`), `:38-47` (заголовок без ограничений: `text-sm font-bold leading-snug`, описание `line-clamp-4`).
- **Как сейчас**: ширина 240px жёстко; заголовок переносится без предела — карточка растёт в высоту сколь угодно; чип типа («Внешнее действие», 10px caps) + бейдж «НОВОЕ» в шапке не помещаются и давят друг друга.
- **Проблема**: канвас-инструменты ограничивают узел и урезают контент с подсказкой в инспекторе (ист. 13); неограниченный рост нод разрушает сетку канвы и минимапу.
- **Как исправить**: `w-64` (256px, кратно 8), заголовок — `line-clamp-3` + `title={block.title}`, чип шапки — без uppercase (см. типографику) `text-[11px] font-semibold truncate`, бейджу «НОВОЕ» оставить `shrink-0`. Полный текст по-прежнему редактируется в Inspector — паттерн «карточка = превью».

### [P1] Кнопки-константы есть, но 6+ кнопок продублированы inline-классами — дрейф стиля

- **Где**: `src/components/Home.tsx:107-108` (кнопка «Нейронка» — копия btnSecondary с `px-3` вместо `px-3.5`), `:156` (копия btnPrimary inline), `:170` (копия btnSecondary inline), `:198,205` (копии btnGhost inline); `src/components/ProjectSettingsModal.tsx:98,105`; `src/components/LlmSettingsModal.tsx:116,123` (копии «Отмена»/«Сохранить»); `src/components/Editor.tsx:55-59` (ещё одна вариация `px-3 py-1.5`).
- **Как сейчас**: `btnPrimary/btnSecondary/btnGhost` определены в `ui.tsx`, но рядом тот же класс-набор переписан руками с отклонениями в паддингах.
- **Проблема**: «copy-paste drift» — через месяц получим три вида primary-кнопки; это и есть механика появления «сгенерированной» неровности (ист. 1: единообразие без системы).
- **Как исправить**: импортировать константы везде: Home.tsx:107 → `className={cx(btnSecondary, 'px-3')}` или согласовать паддинг константы; ProjectSettingsModal.tsx:98 → `btnSecondary`, :105 → `btnPrimary`; LlmSettingsModal.tsx:116 → `btnSecondary`, :123 → `btnPrimary`; Editor.tsx:55-59 → оставить кастомный (режим фичи — отдельная роль), но паддинг привести к `px-2.5 py-1.5`. Правило: в разметке не должно быть литералов `bg-indigo-600 px-3.5` вне `ui.tsx`.

### [P1] Модалка без ARIA и управления фокусом

- **Где**: `src/components/ui.tsx:42-62` (overlay `fixed inset-0 z-50 ... bg-zinc-900/40`; диалог `rounded-2xl bg-white shadow-2xl`).
- **Как сейчас**: есть Esc и клик по фону; нет `role="dialog"`, `aria-modal`, `aria-labelledby`, нет первичного фокуса и возврата фокуса, нет focus-trap — Tab уводит за пределы модалки на фон.
- **Проблема**: для клавиатурного пользователя модалка = ловушка наоборот (контент под оверлеем доступен); это не «слоп», но системный пробел качества, заметный на всех 4 модалках.
- **Как исправить** (минимум без библиотек):
  ```tsx
  const titleId = useId();
  <div className="fixed inset-0 z-50 ..." role="presentation" onMouseDown={...}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      ref={(el) => el?.focus()}          // контейнер с tabIndex={-1}
      tabIndex={-1}
      className={cx('... rounded-xl bg-white shadow-overlay outline-none', width)}
    >
      <h2 id={titleId} ...>
  ```
  Плюс запоминать `document.activeElement` при открытии и возвращать фокус при закрытии.

### [P2] Icon-tiles «иконка в тинтованном квадрате» — в палитре оправданы, в мета-строках нет

- **Где**: `src/components/Palette.tsx:32` (`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg` + `meta.chip`) — оправдано: это легенда палитры; `src/components/Home.tsx:243` (`<PI size={14} className="shrink-0 text-zinc-400" />`) — иконка платформы серым просто «для красоты»; `src/components/Editor.tsx:44` (`<PI size={11} />`) — 11px иконка в мета-строке.
- **Как сейчас**: иконка платформы повторяется в каждой карточке проекта и в шапке редактора без новой информации.
- **Проблема**: ист. 2, штамп №7 — «icon on every card» — иконки должны нести информацию или подписывать действие; серые 11px-иконки в мета-строке — шум, а размер 11px вне шкалы.
- **Как исправить**: в карточке проекта оставить иконку платформы **только в чипе платформы** с цветом семейства (например `rounded-full bg-zinc-100 p-1 text-zinc-600`) либо убрать из мета-строки вовсе; в Editor.tsx:44 поднять до 12px и придать смысл — вынести платформу отдельным бейджем `rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600` рядом с названием.

### [P2] Иконки в разных весах Phosphor — визуальная масса скачет

- **Где**: `src/components/Home.tsx:97` (`weight="duotone"` для логотипа), `:164` (`weight="fill"` для Sparkle), `src/components/BlockNode.tsx:29` (`weight="bold"`), `src/components/Palette.tsx:33` (`weight="bold"`), `src/components/PlatformPicker.tsx:29` (`<I size={22} />` — regular), `src/components/Editor.tsx:64,68` (`weight="fill"` / `weight="bold"`).
- **Как сейчас**: четыре веса (duotone/fill/bold/regular) без правила; в палитре bold при 15px выглядит тяжелее, чем regular 22px в PlatformPicker.
- **Проблема**: ист. 2 (штамп №7-фикс): «standardize stroke weight» — разнобой веса читается как непродуманность.
- **Как исправить**: правило — **regular в UI (16px), bold только внутри чипов нод/палитры (11–15px), duotone только для логотипа, fill только для индикаторов-состояний (галочка, заполненный Lightning)**. Пройтись по всем `weight=` и привести к правилу; PlatformPicker `<I size={22} weight="regular" />` — оставить, но согласовать с меню.

### [P2] window.confirm среди кастомных модалок — два разных мира диалогов

- **Где**: `src/components/Home.tsx:265-268` (`window.confirm(\`Удалить проект «${p.name}»?...\`)`), `src/components/Editor.tsx:108-117` (confirm применения фичи).
- **Как сейчас**: удаление и применение фичи — нативные браузерные диалоги; всё остальное (настройки, промпт) — styled-модалки с Esc/оверлеем.
- **Проблема**: нативный confirm не стилизуется, выглядит «из другой системы», не даёт контекстного действия (в localStorage удаление невозвратно — надо подтверждать названием проекта). Канон для продукта с модалками — свой ConfirmDialog.
- **Как исправить**: добавить в `ui.tsx` `ConfirmDialog` на базе существующего `Modal` (title = «Удалить проект?», body = название, actions = `btnDanger` «Удалить» + `btnSecondary` «Отмена», фокус по умолчанию на «Отмена») и заменить оба `window.confirm`.

### [P2] Чекбокс «Новое / изменение» — единственный нативный контрол в стилизованном UI

- **Где**: `src/components/Inspector.tsx:101-112` (`<input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" ...>` в обёртке `rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5`).
- **Как сейчас**: браузерный чекбокс с accent-color; вся остальная обвязка кастомная.
- **Проблема**: нативный чекбокс разного размера на ОС — выбивается; `accent-indigo-600` не даёт focus-ring на обёртке; клик по обёртке работает (label — хорошо), но видимого фокуса нет.
- **Как исправить**: кастомный чекбокс без зависимостей: `sr-only`-инпут + стилизованный квадрат:
  ```tsx
  <input type="checkbox" className="peer sr-only" ... />
  <span aria-hidden className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-400 bg-white peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600">
    {block.isNew && <Check size={11} weight="bold" className="text-white" />}
  </span>
  ```

### [P2] Загрузочные состояния — только текст «Нейронка думает…», без движения

- **Где**: `src/components/Home.tsx:160-161` (`{drafting ? 'Нейронка думает…' : ...}`), `src/components/PromptModal.tsx:130-132` (`{polishing ? 'Нейронка думает…' : ...}`).
- **Как сейчас**: в момент запроса кнопка меняет текст, иконка исчезает, никакого спиннера/прогресса; кнопка остаётся с прежним цветом.
- **Проблема**: нет обратной связи «система жива» — для не-программистов долгий запрос выглядит зависанием; одновременно это единый момент, где движение было бы уместно (ист. 2, штамп №15: motion только как отклик на действие).
- **Как исправить**: `<Sparkle size={15} weight="fill" className="animate-spin" />` или Phosphor `CircleNotch size={15} className="animate-spin"` рядом с текстом; кнопке добавить `disabled:opacity-50` (есть у btnPrimary — в Home.tsx:156 inline-копия имеет, но без иконки).

### [P2] PlatformPicker — семантика radio-group отсутствует, hover без focus

- **Где**: `src/components/PlatformPicker.tsx:14-33` (div `grid grid-cols-2 gap-2 sm:grid-cols-5` с кнопками).
- **Как сейчас**: выбор из 5 взаимоисключающих вариантов сделан кнопками; скринридер видит 5 отдельных кнопок без состояния «выбрано».
- **Проблема**: это радиогруппа по смыслу; отсутствие `role/aria-checked` — недоступность; визуально выбор дублируется ring, невидимым на белом (см. P1-выделение).
- **Как исправить**: `role="radiogroup" aria-label="Тип продукта"` на контейнер; каждой кнопке `role="radio" aria-checked={value === p.id}`; классы selected → `border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-600/30` (тёмный бордер ≥3:1 и видимый ринг).

### [P2] Кнопка-«стрелка» текстом и разные виды иконочных кнопок в шапке редактора

- **Где**: `src/components/Editor.tsx:33-40` (`className={cx(btnGhost, 'text-lg')}` с содержимым `←`), `:51-71` (toggle фичи — свой стиль), `:72-80` (Gear ghost, «Настройки» ghost с текстом, Download ghost с текстом «.json»), `:81-84` (btnPrimary).
- **Как сейчас**: 4 вида кнопок в одной шапке: текстовая стрелка, иконочная ghost, текстовая ghost, праймари; toggle фичи — пятая.
- **Проблема**: стрелка текстом «←» вне иконко-шрифта — рендерится шрифтом ОС, не совпадает с Phosphor по массе; разнобой паддингов и составов (иконка+текст/только иконка) в одном ряду.
- **Как исправить**: заменить `←` на `<ArrowLeft size={16} />` (Phosphor) в `btnGhost` с `h-8 w-8 justify-center` (иконочные кнопки — квадратные); для «.json» оставить иконку+текст, Gear — только иконка с `aria-label="Настройки нейронки"`; выровнять все на `py-1.5`.

### [P2] index.html: нет favicon, theme-color, description — вкладка «голая»

- **Где**: `src/index.html:1-12` (head содержит только charset, viewport, title).
- **Как сейчас**: браузер запрашивает `/favicon.ico`, получает 404; вкладка — пустой белый квадрат.
- **Проблема**: первое впечатление продукта — вкладка браузера; отсутствие иконки читается как незавершённость (и «сгенерированность» — шаблоны-стартеры дают дефолтную иконку, здесь нет даже её).
- **Как исправить**: добавить SVG-favicon с компасом из логотипа:
  ```html
  <link rel="icon" type="image/svg+xml"
    href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%234f39f6'/%3E%3Cpath d='M16 6l3 10-3 10-3-10z' fill='white'/%3E%3C/svg%3E" />
  <meta name="theme-color" content="#fafaf9" />
  <meta name="description" content="Собери идею программы из простых блоков и получи готовый промпт для нейронки." />
  ```
  (или файл `public/favicon.svg` с CompassTool-контуром).

### [P3] Тёмная тема отсутствует — оформить как осознанное решение

- **Где**: `src/index.css` (жёстко `background: #fafafa; color: #18181b`); `src/components/Canvas.tsx:139-157` (RF без `colorMode`).
- **Как сейчас**: только светлая тема; React Flow 12 умеет `colorMode="system"` из коробки (ист. 11).
- **Проблема**: не баг, а незакрытый вопрос: палитра токенами (направление выше) либо не оставляет выбора, либо делает тёмную тему дешёвой. Сейчас — «недоделка по умолчанию».
- **Как исправить**: задокументировать в README/дизайн-токенах: «тёмная тема не входит в v1» — и подготовить почву: все цвета только через токены; в RF добавить `colorMode="light"` явно (сигнал осознанности, готовность к `dark` позже).

### [P3] border-zinc-300 как единственное различие hover у карточек (≈1.5:1, незаметно)

- **Где**: `src/components/Home.tsx:235` (`hover:border-zinc-300`), `:25`-образец в `btnSecondary` (`border-zinc-300`), `src/components/Palette.tsx:29` (`hover:border-zinc-300`).
- **Как сейчас**: единственный отклик карточки проекта на hover — осветление бордера на почти белый.
- **Проблема**: изменение на 1.5:1 практически невидимо; карточка «мёртвая» на наведение — интерактив не аффордируется (1.4.11-дух: граница интерактивного элемента должна читаться — ист. 10).
- **Как исправить**: `hover:border-zinc-400 hover:bg-zinc-50` (фон + граница — двусигнальный отклик); для карточек проектов добавить `group`-эффект: заголовок `group-hover:text-indigo-700` (ссылочная affordance).

### [P3] Ритм отступов: 10+ комбинаций паддингов, `px-3.5` вне сетки

- **Где**: перечисление: `ui.tsx:7,9` (`px-3.5 py-2`), `ui.tsx:11` (`px-2.5 py-1.5`), `Editor.tsx:55` (`px-3 py-1.5`), `Editor.tsx:99,106` (`px-3 py-1.5`), `Home.tsx:108` (`px-3 py-2`), `Home.tsx:255,263` (`px-2 py-1.5`), `BlockNode.tsx:23` (`px-3 py-1.5`), `Inspector.tsx:52` (`px-2.5 py-1.5`), `Inspector.tsx:101` (`px-3 py-2.5`), модалки `px-5 py-4` (ui.tsx:55,59).
- **Как сейчас**: 14px/12px/10px/8px горизонтальные паддинги вперемешку; `px-3.5` (14px) ломает 4px-шаг.
- **Проблема**: без ритма 4/8 «равномерно неровная» сетка — маркер несистемного дизайна (ист. 8).
- **Как исправить**: константы ролей в `ui.tsx` уже покрывают большинство; выровнять: control=`px-3 py-2`, control-sm=`px-2.5 py-1.5`, tile=`px-3 py-2.5` (Inspector чекбокс — к `px-3 py-2`), панельные — `px-4 py-3`/`px-5 py-4` (модалки — ок). Grep-правило: `px-3.5` = 0.

### [P3] Секция «Новый проект» визуально тяжелее списка проектов — иерархия страниц инвертирована

- **Где**: `src/components/Home.tsx:121` (`rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm` для создания) против `:229` (`grid gap-3 sm:grid-cols-2` карточек списка).
- **Как сейчас**: форма создания — большая белая панель с тенью в центре страницы; список — компактные карточки ниже.
- **Проблема**: для возвращающегося пользователя (основной сценарий — открыть существующий проект) главное действие — список, а он типографически слабее; «равновесность блоков без иерархии» — штамп №6 ист. 2.
- **Как исправить**: ослабить форму: `rounded-xl border border-zinc-200 bg-white p-5` (без shadow-sm), заголовок `text-base font-bold`; усилить список: `h2` остаётся `text-lg`, карточкам — `hover:bg-zinc-50 hover:border-zinc-400`, название проекта `text-sm font-bold` → в карточке первым элементом, добавить «изменён сегодня/вчера» человеческой датой (мелкая, но живая деталь — признак авторства, ист. 4).

### [P3] Системный шрифт-стек без токена: не Inter-слоп, но и не выбор

- **Где**: `src/index.css:11-17` (`ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`).
- **Как сейчас**: системный стек инлайном в body.
- **Проблема**: ист. 2 (штамп №3) — system-ui как дефолт «ничьё» решение; для русского текста системные шрифты дают разный рисунок на Win/macOS.
- **Как исправить**: минимум — перенести в `@theme { --font-sans: ... }` и ссылаться через `font-sans`; рекомендуемый апгрейд — **Golos Text** (свободный, отличная кириллица, характерный, не Inter): `--font-sans: 'Golos Text', ui-sans-serif, system-ui, sans-serif;` + `@font-face`/Google Fonts в `index.html`. Для моно-промпта (`PromptModal.tsx:98 font-mono`) добавить `--font-mono: 'JetBrains Mono', ui-monospace, monospace`.

---

## Чеклист исправлений

Порядок = зависимости: сначала токены и глобальные состояния, потом компоненты.

1. [ ] `src/index.css`: добавить блок `@theme` (paper/ink/ring/feature + radius-роли + shadow-node/overlay + --font-sans/--font-mono), глобальное `:focus-visible`-правило, переменные `--xy-*` для React Flow; убрать hex из `.react-flow__handle`.
2. [ ] `src/index.html`: favicon (SVG data-URL или `public/favicon.svg`), `theme-color`, `meta description`.
3. [ ] `src/types.ts`: ввести `BLOCK_COLORS` (chip/border-400/headerBg/minimap-hex) как единственный источник палитры блоков; `source` → teal; удалить дубли в `Canvas.tsx:29-36`.
4. [ ] `src/components/ui.tsx`: константы кнопок — добавить `focus-visible`-классы, убрать `shadow-sm`, выровнять паддинги (control=px-3 py-2, sm=px-2.5 py-1.5); `inputCls` → `focus:border-indigo-600 focus:ring-indigo-600/25`; добавить `fieldLabel` и `ConfirmDialog`; Modal → `role="dialog" aria-modal aria-labelledby` + фокус-менеджмент; `rounded-2xl` → `rounded-xl`, `shadow-2xl` → `shadow-overlay`.
5. [ ] Глобальная замена `text-zinc-400` → `text-zinc-500` (мета) / `text-zinc-600` (контентные подсказки); `text-[9px]/[10px]/[11px]` → `text-[11px]`/`text-xs` по правилам; `font-black` → `font-bold`; uppercase-лейблы → `fieldLabel` (10 мест).
6. [ ] `src/components/BlockNode.tsx`: `w-64 overflow-hidden rounded-xl border-2 shadow-node`; selected → `border-zinc-800 ring-2 ring-zinc-800/15`; чип `text-[11px] font-semibold` без uppercase/tracking; «НОВОЕ» → `rounded-full bg-red-100 text-red-700 text-[10px] font-bold`; заголовок `line-clamp-3`; `rounded-t-[10px]` удалить.
7. [ ] `src/components/Canvas.tsx`: edges — stroke zinc-500 1.75, selected indigo, рендер `label` с bg-подложкой; `Background gap={24} size={2}`; MiniMap стилизованный (`bgColor`, `maskColor`, `nodeStrokeColor`, `position`); `colorMode="light"` явно; пустое состояние — без `pointer-events-none`, с иконкой и кнопкой «Добавить блок», текст `text-zinc-600`.
8. [ ] `src/components/Editor.tsx`: feature-CTA `bg-amber-700 hover:bg-amber-800` (было amber-600/500); «Выйти» → `text-amber-800`; toggle фичи паддинг `px-2.5 py-1.5`; `←` → `<ArrowLeft size={16} />` в квадратной ghost-кнопке; `text-[11px]` мета → `text-xs` + бейдж платформы; ConfirmDialog вместо window.confirm.
9. [ ] `src/components/Home.tsx`: inline-кнопки → btn-константы; индикатор ключа → emerald-600 + `role="img" aria-label`; пустое состояние → `text-zinc-600` + иконка; карточкам `hover:border-zinc-400 hover:bg-zinc-50` + `group-hover` на названии; форма секции p-5/rounded-xl без shadow; h1 → `text-2xl font-bold tracking-tight`; ConfirmDialog удаления; спиннер в «Нейронка думает…».
10. [ ] `src/components/Palette.tsx`: подсказки → `text-xs text-zinc-500`; hint-кнопки — aria-describedby вместо title; фокус-стили от глобального правила (проверить `cursor-grab` не мешает outline).
11. [ ] `src/components/Inspector.tsx`: шаги-цифры `text-zinc-600`; чип без uppercase; btnDanger → `text-red-700 border-red-300 hover:bg-red-100`; кастомный чекбокс (peer + Check); лейблы → fieldLabel.
12. [ ] `src/components/PlatformPicker.tsx`: radiogroup/aria-checked; selected `border-indigo-600 ring-indigo-600/30`; hover-пары с focus.
13. [ ] `src/components/ProjectSettingsModal.tsx` + `LlmSettingsModal.tsx`: «Отмена»/«Сохранить» → btnSecondary/btnPrimary; лейблы → fieldLabel; хинты → text-zinc-500.
14. [ ] `src/components/PromptModal.tsx`: violet-полировка — оставить роль, выровнять паддинги; счётчик → `text-zinc-500`; textarea `font-mono` через `--font-mono`.
15. [ ] `src/components/icons.tsx` + все `weight=`: правило regular/bold/fill/duotone (см. находку P2).
16. [ ] Финальная проверка-grep: `text-zinc-400`, `text-\[(9|10|11)px\]`, `font-black`, `px-3.5`, `rounded-2xl`, `shadow-sm`, `rounded-t-\[` — ноль результатов; прогнать ключевые пары цветов через контраст-чекер (zinc-500+, amber-700, red-700, white-on-red-600).

---

*Отчёт составлен по состоянию файлов на 2026-11-07. Все классы и номера строк дословны на момент аудита.*

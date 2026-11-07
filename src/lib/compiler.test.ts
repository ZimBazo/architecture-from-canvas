import { describe, expect, it } from 'vitest';
import { compilePrompt } from './compiler';
import type { Project } from '../types';

function fixtureProject(): Project {
  const now = Date.now();
  const source = {
    id: 'b1',
    type: 'source' as const,
    title: 'Загрузка уроков',
    description: 'Пользователь загружает уроки',
    isNew: false,
    position: { x: 0, y: 0 },
  };
  const storage = {
    id: 'b2',
    type: 'storage' as const,
    title: 'Хранилище уроков',
    description: 'Уроки хранятся',
    isNew: false,
    position: { x: 100, y: 0 },
  };
  const agent = {
    id: 'b3',
    type: 'agent' as const,
    title: 'ИИ-аналитик',
    description: 'Нейросеть читает уроки и делает отчёт',
    isNew: true,
    position: { x: 200, y: 0 },
  };
  return {
    id: 'p1',
    name: 'Уроки и отчёты',
    goal: 'Программа для отчётов о прогрессе',
    platform: 'web',
    blocks: [source, storage, agent],
    links: [
      { id: 'l1', from: 'b1', to: 'b2' },
      { id: 'l2', from: 'b2', to: 'b3', label: 'раз в неделю' },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

describe('compilePrompt (полный проект)', () => {
  const prompt = compilePrompt(fixtureProject(), 'full');

  it('содержит имя проекта и цель', () => {
    expect(prompt).toContain('# Задача: Уроки и отчёты');
    expect(prompt).toContain('Программа для отчётов о прогрессе');
  });

  it('содержит описание платформы', () => {
    expect(prompt).toContain('веб-приложение');
  });

  it('группирует блоки по типам с их описаниями', () => {
    expect(prompt).toContain('### Источник');
    expect(prompt).toContain('**Загрузка уроков** — Пользователь загружает уроки');
    expect(prompt).toContain('### Хранилище');
    expect(prompt).toContain('### ИИ-агент');
  });

  it('перечисляет связи между блоками', () => {
    expect(prompt).toContain('**Загрузка уроков** → **Хранилище уроков**');
    expect(prompt).toContain('**Хранилище уроков** → **ИИ-аналитик** — раз в неделю');
  });

  it('содержит правила для нейросети и критерии готовности', () => {
    expect(prompt).toContain('## Как работать');
    expect(prompt).toContain('Сам выбери подходящие технологии');
    expect(prompt).toContain('## Что считается готовностью');
  });
});

describe('compilePrompt (изменение / фича)', () => {
  const prompt = compilePrompt(fixtureProject(), 'change');

  it('относит существующие блоки к существующей системе', () => {
    expect(prompt).toContain('## Существующая система');
    expect(prompt).toContain('**Загрузка уроков** — Пользователь загружает уроки');
    expect(prompt).not.toMatch(/## Что добавляем[\s\S]*Загрузка уроков/);
  });

  it('новые блоки попадают в раздел добавляемого', () => {
    expect(prompt).toContain('## Что добавляем или меняем');
    expect(prompt).toContain('**ИИ-аналитик** — Нейросеть читает уроки и делает отчёт');
  });

  it('показывает только связи с участием новых блоков', () => {
    expect(prompt).toContain('**Хранилище уроков** → **ИИ-аналитик** — раз в неделю');
    expect(prompt).not.toContain('**Загрузка уроков** → **Хранилище уроков**');
  });

  it('запрещает ломать существующее поведение', () => {
    expect(prompt).toContain('Не ломай существующее поведение');
  });
});

describe('compilePrompt (пустые и граничные случаи)', () => {
  it('пустой проект не падает и честно сообщает об этом', () => {
    const project = { ...fixtureProject(), blocks: [], links: [] };
    const prompt = compilePrompt(project, 'full');
    expect(prompt).toContain('# Задача: Уроки и отчёты');
    expect(prompt).toContain('пустой холст');
  });

  it('блок без названия получает «Без названия»', () => {
    const project = fixtureProject();
    const b = { ...project.blocks[0], title: '' };
    const prompt = compilePrompt({ ...project, blocks: [b] }, 'full');
    expect(prompt).toContain('**Без названия**');
  });

  it('change-режим без новых блоков подсказывает включить режим фичи', () => {
    const project = fixtureProject();
    const prompt = compilePrompt(
      { ...project, blocks: project.blocks.map((b) => ({ ...b, isNew: false })) },
      'change',
    );
    expect(prompt).toContain('блоки с пометкой «Новое» не найдены');
  });
});

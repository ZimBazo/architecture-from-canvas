import { describe, expect, it } from 'vitest';
import { normalizeProject } from './io';
import type { Project } from '../types';

function makeProject(): Project {
  return {
    id: 'p1',
    name: 'Тестовый проект',
    goal: 'Цель',
    platform: 'web',
    blocks: [
      { id: 'b1', type: 'screen', title: 'Экран', description: '', position: { x: 0, y: 0 } },
      { id: 'b2', type: 'note', title: 'Заметка', description: '', position: { x: 1, y: 0 } },
    ],
    links: [{ id: 'l1', from: 'b1', to: 'b2', label: 'раз в неделю' }],
    createdAt: 1,
    updatedAt: 1,
  };
}

describe('normalizeProject', () => {
  it('round-trip экспорт → импорт сохраняет блоки, подписи связей и поля проекта', () => {
    const fresh: Project = JSON.parse(JSON.stringify(makeProject()));
    const out = normalizeProject(fresh);
    expect(out).not.toBeNull();
    expect(out?.id).toBe('p1');
    expect(out?.name).toBe('Тестовый проект');
    expect(out?.platform).toBe('web');
    expect(out?.blocks.map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(out?.links).toHaveLength(1);
    expect(out?.links[0]?.label).toBe('раз в неделю');
  });

  it('отбрасывает блоки с дублирующимися id, оставляя первый', () => {
    const dirty = makeProject();
    dirty.blocks = [...dirty.blocks, { ...dirty.blocks[0], title: 'дубль' }];
    const out = normalizeProject(dirty);
    expect(out?.blocks).toHaveLength(2);
    expect(out?.blocks.map((b) => b.title)).toEqual(['Экран', 'Заметка']);
  });

  it('связь на отброшенный (несуществующий) блок удаляется, корректная — остаётся', () => {
    const dirty = makeProject();
    dirty.links = [
      ...dirty.links,
      { id: 'l2', from: 'b1', to: 'b9' },
      { id: 'l3', from: 'b9', to: 'b1' },
    ];
    const out = normalizeProject(dirty);
    expect(out?.links.map((l) => l.id)).toEqual(['l1']);
  });

  it('пустая подпись связи не сохраняется', () => {
    const dirty = makeProject();
    dirty.links = [{ id: 'l1', from: 'b1', to: 'b2', label: '   ' }];
    const out = normalizeProject(dirty);
    expect(out?.links[0]).not.toHaveProperty('label');
  });

  it('сохраняет id проекта, даже если он совпадает с id платформы (без хака PLATFORMS.some)', () => {
    const out = normalizeProject({ ...makeProject(), id: 'web' });
    expect(out?.id).toBe('web');
  });

  it('генерирует id, если его нет', () => {
    const out = normalizeProject({ ...makeProject(), id: '' });
    expect(out?.id).not.toBe('');
    expect(out?.id.length).toBeGreaterThan(0);
  });

  it('возвращает null для мусора вместо проекта', () => {
    expect(normalizeProject(null)).toBeNull();
    expect(normalizeProject('строка')).toBeNull();
    expect(normalizeProject(42)).toBeNull();
    expect(normalizeProject(['массив'])).toBeNull();
  });

  it('незнакомый тип блока и платформа заменяются безопасными значениями', () => {
    const out = normalizeProject({
      blocks: [{ id: 'b1', type: 'alien' }],
      links: [],
      platform: 'alien',
    });
    expect(out?.blocks[0]?.type).toBe('note');
    expect(out?.platform).toBe('any');
  });

  it('блоки без id не проходят валидацию', () => {
    const out = normalizeProject({
      blocks: [{ type: 'screen' }, { id: '', title: 'x' }],
      links: [],
    });
    expect(out?.blocks).toHaveLength(0);
  });
});

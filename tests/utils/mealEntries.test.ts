import { describe, expect, it } from 'vitest';
import type { Ingredient, PlanEntry } from '../../src/types';
import { getEntryCategory, sortByCategory, splitMealEntries } from '../../src/utils/mealEntries';

const ingredientMap = new Map<string, Ingredient>([
  ['tofu', { id: 'tofu', name: '豆腐', category: '赤' }],
  ['kome', { id: 'kome', name: '米', category: '黄' }],
  ['ninjin', { id: 'ninjin', name: 'にんじん', category: '緑' }],
]);

const entry = (id: string, ingredientId: string, recipeGroupId?: string): PlanEntry => ({
  id,
  ingredientId,
  grams: 10,
  recipeGroupId,
  recipeId: recipeGroupId ? `recipe-of-${recipeGroupId}` : undefined,
});

describe('splitMealEntries', () => {
  it('同じ料理として追加した食材をまとめ、個別に追加した食材と分ける', () => {
    const { groups, singles } = splitMealEntries([
      entry('1', 'kome', 'g1'),
      entry('2', 'ninjin'),
      entry('3', 'tofu', 'g1'),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].recipeId).toBe('recipe-of-g1');
    expect(groups[0].entries.map((e) => e.id)).toEqual(['1', '3']);
    expect(singles.map((e) => e.id)).toEqual(['2']);
  });

  it('同じ料理を2回追加した場合は別々のグループになる', () => {
    const { groups } = splitMealEntries([entry('1', 'kome', 'g1'), entry('2', 'kome', 'g2')]);
    expect(groups.map((g) => g.recipeGroupId)).toEqual(['g1', 'g2']);
  });
});

describe('getEntryCategory', () => {
  it('削除済みの食材は緑として扱う', () => {
    expect(getEntryCategory(entry('1', 'deleted'), ingredientMap)).toBe('緑');
  });
});

describe('sortByCategory', () => {
  it('赤→黄→緑の順に並べ、元の配列は変更しない', () => {
    const entries = [entry('1', 'ninjin'), entry('2', 'kome'), entry('3', 'tofu')];
    expect(sortByCategory(entries, ingredientMap).map((e) => e.id)).toEqual(['3', '2', '1']);
    expect(entries.map((e) => e.id)).toEqual(['1', '2', '3']);
  });

  it('同じ食品群の中では追加した順を保つ', () => {
    const entries = [entry('1', 'ninjin'), entry('2', 'deleted'), entry('3', 'ninjin')];
    expect(sortByCategory(entries, ingredientMap).map((e) => e.id)).toEqual(['1', '2', '3']);
  });
});

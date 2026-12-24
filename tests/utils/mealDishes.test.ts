import { describe, expect, it } from 'vitest';
import type { PlanEntry, Recipe } from '../../src/types';
import {
  DELETED_RECIPE_NAME,
  resolveDishName,
  splitMealEntries,
  toBaseGrams,
} from '../../src/utils/mealDishes';

const entry = (id: string, extra: Partial<PlanEntry> = {}): PlanEntry => ({
  id,
  ingredientId: id,
  grams: 10,
  ...extra,
});

describe('splitMealEntries', () => {
  it('料理ごとのまとまりと単品に分け、同じ料理の2皿は別々に扱う', () => {
    const { dishes, singles } = splitMealEntries([
      entry('a', { recipeId: 'r', recipeGroupId: 'g1' }),
      entry('b'),
      entry('c', { recipeId: 'r', recipeGroupId: 'g2' }),
      entry('d', { recipeId: 'r', recipeGroupId: 'g1', grams: 5 }),
    ]);
    expect(dishes.map((d) => [d.recipeGroupId, d.entries.map((e) => e.id), d.totalGrams])).toEqual([
      ['g1', ['a', 'd'], 15],
      ['g2', ['c'], 10],
    ]);
    expect(singles.map((e) => e.id)).toEqual(['b']);
  });
});

describe('resolveDishName', () => {
  const recipe: Recipe = { id: 'r', name: '新しい名前', items: [] };
  const dishOf = (extra: Partial<PlanEntry>) =>
    splitMealEntries([entry('a', { recipeId: 'r', recipeGroupId: 'g', ...extra })]).dishes[0];

  it('マスタの名前、残した名前、固定文言の順に使う', () => {
    const withName = dishOf({ recipeName: '残した名前' });
    expect(resolveDishName(withName, new Map([['r', recipe]]))).toBe('新しい名前');
    expect(resolveDishName(withName, new Map())).toBe('残した名前');
    expect(resolveDishName(dishOf({}), new Map())).toBe(DELETED_RECIPE_NAME);
  });
});

describe('toBaseGrams', () => {
  it('2倍で追加した料理に足す食材は半分の値を基準にする', () => {
    expect(toBaseGrams([entry('a', { grams: 40, baseGrams: 20 })], 10)).toBe(5);
  });
  it('基準が求められないときは入力値をそのまま使う', () => {
    expect(toBaseGrams([], 10)).toBe(10);
  });
});

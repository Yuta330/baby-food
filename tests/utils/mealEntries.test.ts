import { describe, expect, it } from 'vitest';
import type { Ingredient, PlanEntry, Recipe } from '../../src/types';
import {
  copyMealEntries,
  createOneTimeEntries,
  getEntryCategory,
  getMealEntries,
  getPresentCategories,
  resolveRecipeName,
  sortByCategory,
  splitMealEntries,
} from '../../src/utils/mealEntries';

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

describe('resolveRecipeName', () => {
  it('マスタの名前、削除時に残した名前、固定文言の順に使う', () => {
    const recipe: Recipe = { id: 'r', name: '新しい名前', items: [] };
    const named = { recipeId: 'r', entries: [{ ...entry('1', 'kome'), recipeName: '残した名前' }] };
    expect(resolveRecipeName(named, new Map([['r', recipe]]))).toBe('新しい名前');
    expect(resolveRecipeName(named, new Map())).toBe('残した名前');
    expect(resolveRecipeName({ recipeId: 'r', entries: [] }, new Map())).toBe('(削除された料理)');
  });
});

describe('getMealEntries', () => {
  it('指定した日と食事の中身を返し、なければ空を返す', () => {
    const entries = [entry('1', 'kome')];
    const weekPlans = [
      { weekStartDate: '2026-07-20', days: [{ date: '2026-07-21', meals: [{ id: 'm', entries }] }] },
    ];
    expect(getMealEntries(weekPlans, '2026-07-21', 0)).toEqual(entries);
    expect(getMealEntries(weekPlans, '2026-07-21', 1)).toEqual([]);
    expect(getMealEntries(weekPlans, '2026-07-14', 0)).toEqual([]);
  });
});

describe('copyMealEntries', () => {
  const source = [
    entry('1', 'kome', 'g1'),
    entry('2', 'tofu', 'g1'),
    entry('3', 'ninjin'),
  ];

  it('料理のまとまりを保ったまま、idとrecipeGroupIdを振り直す', () => {
    const copied = copyMealEntries(source, [], ingredientMap, null);
    expect(copied.map((e) => e.ingredientId)).toEqual(['kome', 'tofu', 'ninjin']);
    expect(copied[0].recipeId).toBe('recipe-of-g1');
    expect(copied[0].recipeGroupId).toBe(copied[1].recipeGroupId);
    expect(copied[0].recipeGroupId).not.toBe('g1');
    expect(copied[2].recipeGroupId).toBeUndefined();
    expect(new Set([...source, ...copied].map((e) => e.id)).size).toBe(6);
  });

  it('コピー先にすでにある料理と食材は重複させない', () => {
    const dish = { ...entry('9', 'kome', 'g9'), recipeId: 'recipe-of-g1' };
    expect(copyMealEntries(source, [dish], ingredientMap, null).map((e) => e.ingredientId)).toEqual([
      'ninjin',
    ]);
    const once = copyMealEntries(source, [], ingredientMap, null);
    expect(copyMealEntries(source, once, ingredientMap, null)).toEqual([]);
  });

  it('月齢的に禁止の食材はコピーしない', () => {
    const honey: Ingredient = {
      id: 'honey',
      name: 'はちみつ',
      category: '緑',
      minAgeMonths: 12,
      prohibited: true,
    };
    const map = new Map([...ingredientMap, ['honey', honey] as const]);
    const withHoney = [entry('1', 'kome'), entry('2', 'honey')];
    expect(copyMealEntries(withHoney, [], map, 11).map((e) => e.ingredientId)).toEqual(['kome']);
    expect(copyMealEntries(withHoney, [], map, 12)).toHaveLength(2);
  });
});

describe('createOneTimeEntries', () => {
  it('食材がなくても名前が残り、食材としては数えない', () => {
    const entries = createOneTimeEntries('市販のおかゆ', 'ご飯', []);
    const [group] = splitMealEntries(entries).groups;
    expect(resolveRecipeName(group, new Map())).toBe('市販のおかゆ');
    expect(sortByCategory(entries, ingredientMap)).toEqual([]);
    expect(getPresentCategories(entries, ingredientMap).size).toBe(0);
  });

  it('ほかの食事へ複製でき、同じ名前のメニューがあれば足さない', () => {
    const entries = createOneTimeEntries('市販のおかゆ', 'ご飯', []);
    const copied = copyMealEntries(entries, [], ingredientMap, null);
    expect(copied).toMatchObject([{ recipeName: '市販のおかゆ', recipeRole: 'ご飯' }]);
    expect(copied[0].recipeGroupId).not.toBe(entries[0].recipeGroupId);
    expect(copyMealEntries(entries, copied, ingredientMap, null)).toEqual([]);
  });
});

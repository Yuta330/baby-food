import { describe, expect, it } from 'vitest';
import type { Ingredient, PlanEntry, Recipe, WeekPlan } from '../../src/types';
import {
  findIngredientByName,
  getRecipeCautions,
  getRecipeUsageMap,
  searchRecipes,
} from '../../src/utils/recipeInsight';
import { summarizeWeek, summarizeWeekDishes } from '../../src/utils/summary';

const ingredients: Ingredient[] = [
  { id: 'rice', name: '米', category: '黄', minAgeMonths: 5 },
  { id: 'egg', name: 'たまご', category: '赤', minAgeMonths: 12 },
  { id: 'honey', name: 'はちみつ', category: '緑', minAgeMonths: 12, prohibited: true },
];
const ingredientMap = new Map(ingredients.map((i) => [i.id, i]));
const recipe = (id: string, name: string, ...ids: string[]): Recipe => ({
  id,
  name,
  items: ids.map((ingredientId) => ({ ingredientId })),
});
const kayu = recipe('kayu', 'おかゆ', 'rice');
const omurice = recipe('omu', 'オムライス', 'rice', 'egg');
const toast = recipe('toast', 'トースト', 'honey', 'deleted');

const dish = (recipeId: string, recipeGroupId: string): PlanEntry[] =>
  ['rice', 'egg'].map((ingredientId) => ({
    id: `${recipeGroupId}-${ingredientId}`,
    ingredientId,
    grams: 10,
    recipeId,
    recipeGroupId,
  }));
const week: WeekPlan = {
  weekStartDate: '2026-07-20',
  days: [
    {
      date: '2026-07-20',
      meals: [
        { id: 'm1', entries: [...dish('omu', 'g1'), ...dish('kayu', 'g2')] },
        { id: 'm2', entries: dish('omu', 'g3') },
      ],
    },
    { date: '2026-07-22', meals: [{ id: 'm3', entries: dish('kayu', 'g2') }] },
    { date: '2026-07-24', meals: [{ id: 'm4', entries: dish('omu', 'g4') }] },
  ],
};

describe('getRecipeUsageMap', () => {
  it('食材数ではなく皿数で数え、今日より後の予定は含めない', () => {
    const usage = getRecipeUsageMap([week], '2026-07-22');
    expect(usage.get('omu')).toEqual({ count: 2, lastDate: '2026-07-20' });
    // 週コピーで同じrecipeGroupIdが別の日に現れても、それぞれ1回と数える
    expect(usage.get('kayu')).toEqual({ count: 2, lastDate: '2026-07-22' });
  });

  it('開始日を指定すると、それより前の献立は数えない', () => {
    const usage = getRecipeUsageMap([week], '2026-07-24', '2026-07-22');
    expect(usage.get('omu')).toEqual({ count: 1, lastDate: '2026-07-24' });
    expect(usage.get('kayu')).toEqual({ count: 1, lastDate: '2026-07-22' });
  });
});

describe('getRecipeCautions', () => {
  const names = (r: Recipe, dates: Map<string, string>, age: number | null) => {
    const c = getRecipeCautions(r, ingredientMap, dates, age, '2026-07-22');
    return [c.forbidden, c.notYetRecommended, c.firstTime].map((list) => list.map((i) => i.id));
  };

  it('禁止、推奨月齢前、初めての食材を分け、削除済みの食材は無視する', () => {
    expect(names(omurice, new Map([['rice', '2026-07-01']]), 11)).toEqual([[], ['egg'], ['egg']]);
    expect(names(toast, new Map([['honey', '2026-07-01']]), 11)).toEqual([['honey'], [], []]);
  });

  it('その日より前に食べていなければ初めてとして扱う', () => {
    expect(names(kayu, new Map([['rice', '2026-07-22']]), null)[2]).toEqual(['rice']);
    expect(names(kayu, new Map([['rice', '2026-07-21']]), null)[2]).toEqual([]);
  });
});

describe('searchRecipes', () => {
  const usage = getRecipeUsageMap([week], '2026-07-22');
  const search = (query: string) =>
    searchRecipes([toast, omurice, kayu], query, ingredientMap, usage).map((r) => r.id);

  it('回数の多い順、同じなら最近の順に並べ、食べていない料理は末尾にする', () => {
    expect(search('')).toEqual(['kayu', 'omu', 'toast']);
    const all = getRecipeUsageMap([week], '2026-07-24');
    expect(searchRecipes([kayu, omurice], '', ingredientMap, all)[0].id).toBe('omu');
  });
  it('料理名と食材名の両方で探せる', () => {
    expect(search('トースト')).toEqual(['toast']);
    expect(search(' たまご ')).toEqual(['omu']);
    expect(search('タマゴ')).toEqual(['omu']);
  });
});

describe('findIngredientByName', () => {
  it('ひらがな・カタカナや全角半角の違いを無視し、部分一致や空欄は一致としない', () => {
    expect(findIngredientByName(ingredients, ' タマゴ ')?.id).toBe('egg');
    expect(findIngredientByName(ingredients, 'たま')).toBeUndefined();
    expect(findIngredientByName(ingredients, ' ')).toBeUndefined();
  });
});

describe('summarizeWeek', () => {
  it('食材ごとに食事の数を数え、同じ食事の複数の料理に入っていても1回とする', () => {
    const rows = summarizeWeek('2026-07-20', week, ingredients, [omurice, kayu], new Map());
    expect(rows.map((r) => [r.ingredientId, r.count, r.uses])).toEqual([
      ['egg', 4, ['オムライス', 'おかゆ']],
      ['rice', 4, ['オムライス', 'おかゆ']],
    ]);
  });

  it('料理にせず入れた食材の使い道は「単品」とする', () => {
    const single: WeekPlan = {
      weekStartDate: '2026-07-20',
      days: [
        { date: '2026-07-20', meals: [{ id: 'm', entries: [{ id: 'e', ingredientId: 'egg' }] }] },
      ],
    };
    const rows = summarizeWeek('2026-07-20', single, ingredients, [], new Map());
    expect(rows.map((r) => [r.count, r.uses])).toEqual([[1, ['単品']]]);
  });
});

describe('summarizeWeekDishes', () => {
  it('料理ごとの食数を、種類の順、同じ種類では多い順にまとめる', () => {
    const summarize = (omuriceRole: Recipe['role']) =>
      summarizeWeekDishes(week, [
        { ...omurice, role: omuriceRole },
        { ...kayu, role: 'ご飯' },
      ]).map((r) => [r.name, r.role, r.count]);
    expect(summarize('ご飯')).toEqual([
      ['オムライス', 'ご飯', 3],
      ['おかゆ', 'ご飯', 2],
    ]);
    expect(summarize('メイン')).toEqual([
      ['おかゆ', 'ご飯', 2],
      ['オムライス', 'メイン', 3],
    ]);
    expect(summarizeWeekDishes(undefined, [])).toEqual([]);
  });
});

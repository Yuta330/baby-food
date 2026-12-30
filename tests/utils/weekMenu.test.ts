import { describe, expect, it } from 'vitest';
import { appDataReducer } from '../../src/context/AppDataContext';
import type { Ingredient, MealRole, PlanEntry, Recipe } from '../../src/types';
import { createOneTimeEntries } from '../../src/utils/mealEntries';
import {
  arrangeWeekMenu,
  cycleDish,
  getDishKeys,
  getDishRole,
  getFruitYogurtSuggestions,
  getMenuChanges,
  getMissingRoles,
  getRecipeRole,
  getWeekSlots,
  type WeekMenu,
} from '../../src/utils/weekMenu';

const WEEK = '2026-07-20';
const slots = getWeekSlots(WEEK, undefined, {
  secondMealStartDate: '2026-07-01',
  thirdMealStartDate: '2026-07-01',
});
const picks = new Map<MealRole, string[]>([
  ['ご飯', ['g1', 'g2']],
  ['メイン', ['m1', 'm2', 'm3']],
  ['スープ', ['s1', 's2', 's3']],
  ['果物・ヨーグルト', ['f1']],
]);
const getRole = (key: string) => [...picks.keys()].find((role) => picks.get(role)!.includes(key));
const count = (menu: WeekMenu, key: string) =>
  [...menu.values()].filter((keys) => keys.includes(key)).length;

describe('getRecipeRole', () => {
  it('設定した区分を優先し、未設定なら料理名から推定する', () => {
    expect(getRecipeRole({ name: '軟飯', role: 'メイン' })).toBe('メイン');
    expect(getRecipeRole({ name: '軟飯' })).toBe('ご飯');
    expect(getRecipeRole({ name: 'パンプキンスープ' })).toBe('スープ');
    expect(getRecipeRole({ name: 'バナナヨーグルト' })).toBe('果物・ヨーグルト');
    expect(getRecipeRole({ name: 'ハンバーグ' })).toBeUndefined();
  });
});

describe('arrangeWeekMenu', () => {
  const menu = arrangeWeekMenu(slots, new Map(), picks, getRole, () => true);
  const at = (role: MealRole) =>
    slots.map((s) => menu.get(s.id)!.find((key) => getRole(key) === role)!);

  it('すべての食事に各区分を1品ずつ入れ、回数の差を1回以内にする', () => {
    expect(slots).toHaveLength(21);
    for (const s of slots) expect(menu.get(s.id)).toHaveLength(4);
    for (const keys of picks.values()) {
      const counts = keys.map((key) => count(menu, key));
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('メインとスープは、直前の食事とも前の日の同じ食事とも重ならない', () => {
    for (const role of ['メイン', 'スープ'] as const) {
      const dishes = at(role);
      dishes.forEach((key, i) => {
        if (i >= 1) expect(key).not.toBe(dishes[i - 1]);
        if (i >= 3) expect(key).not.toBe(dishes[i - 3]);
      });
    }
  });

  it('メインとスープの組み合わせが固定されない', () => {
    const soups = at('スープ');
    const pairs = new Set(at('メイン').map((main, i) => main + soups[i]));
    expect(pairs.size).toBeGreaterThanOrEqual(6);
  });

  it('入っている区分と対象外の日には足さず、入っている分も回数に数える', () => {
    const current: WeekMenu = new Map([
      ['2026-07-20/0', ['m1', 'x']],
      ['2026-07-22/0', ['m1']],
    ]);
    const next = arrangeWeekMenu(slots, current, picks, getRole, (s) => s.date >= '2026-07-22');
    expect(next.get('2026-07-20/0')).toEqual(['m1', 'x']);
    expect(next.get('2026-07-21/0')).toEqual([]);
    expect(next.get('2026-07-22/0')!.filter((key) => getRole(key) === 'メイン')).toEqual(['m1']);
    expect(['m1', 'm2', 'm3'].map((key) => count(next, key)).sort()).toEqual([5, 5, 6]);
  });
});

describe('arrangeWeekMenuの食数の上限', () => {
  it('作った数までしか入れず、足りない分は週の後ろを空ける', () => {
    const limits = new Map([
      ['m1', 3],
      ['m2', 8],
      ['m3', 0],
    ]);
    const menu = arrangeWeekMenu(slots, new Map(), picks, getRole, () => true, limits);
    expect(['m1', 'm2', 'm3'].map((key) => count(menu, key))).toEqual([3, 8, 0]);
    const filled = slots.map((s) => menu.get(s.id)!.some((key) => getRole(key) === 'メイン'));
    expect(filled).toEqual(slots.map((_, i) => i < 11));
    expect(count(menu, 's1')).toBe(7);
  });
});

describe('getMenuChanges / UPDATE_WEEK_MENU', () => {
  const ingredientMap = new Map<string, Ingredient>([
    ['a', { id: 'a', name: '米', category: '黄' }],
    ['b', { id: 'b', name: 'バナナ', category: '緑' }],
  ]);
  const recipe = (id: string): Recipe => ({ id, name: id, items: [{ ingredientId: 'a' }] });
  const recipeMap = new Map([recipe('r1'), recipe('r2')].map((r) => [r.id, r]));

  it('残す料理はその日だけの変更ごと保ち、増減した分だけを反映する', () => {
    const entries: PlanEntry[] = [
      { id: 'e1', ingredientId: 'a', recipeId: 'r1', recipeGroupId: 'g1' },
      { id: 'e2', ingredientId: 'b', recipeId: 'r1', recipeGroupId: 'g1' },
      { id: 'e3', ingredientId: 'a', recipeId: 'gone', recipeGroupId: 'g2' },
    ];
    const state = appDataReducer(
      { ingredients: [], weekPlans: [], settings: {}, recipes: [], cookedDishes: [] },
      { type: 'ADD_ENTRIES', weekStartDate: WEEK, date: WEEK, mealIndex: 0, entries },
    );
    const menu: WeekMenu = new Map([
      ['2026-07-20/0', ['recipe:r1', 'food:b']],
      ['2026-07-21/2', ['recipe:r2']],
    ]);
    const changes = getMenuChanges(
      slots,
      menu,
      (s) => (s.id === '2026-07-20/0' ? entries : []),
      recipeMap,
      ingredientMap,
    );
    expect(changes).toHaveLength(2);
    const next = appDataReducer(state, { type: 'UPDATE_WEEK_MENU', weekStartDate: WEEK, changes });
    const [mon, tue] = next.weekPlans[0].days;
    expect(mon.meals[0].entries.slice(0, 2)).toEqual(entries.slice(0, 2));
    expect(mon.meals[0].entries.slice(2)).toMatchObject([{ ingredientId: 'b' }]);
    expect(tue.meals[2].entries).toMatchObject([{ ingredientId: 'a', recipeId: 'r2' }]);
  });
});

describe('cycleDish', () => {
  const isRice = (key: string) => key.startsWith('g');

  it('候補を順に切り替え、最後の次は「なし」、その次は最初に戻る', () => {
    const cycle = (keys: string[]) => cycleDish(keys, ['g1', 'g2'], isRice, true);
    const steps = [['m1']];
    for (let i = 0; i < 4; i++) steps.push(cycle(steps[i]));
    expect(steps.slice(1)).toEqual([['m1', 'g1'], ['m1', 'g2'], ['m1'], ['m1', 'g1']]);
  });

  it('候補にない料理は最初の候補に替え、候補がなければ外す', () => {
    expect(cycleDish(['g9'], ['g1'], isRice, true)).toEqual(['g1']);
    expect(cycleDish(['g9', 'm1'], [], isRice, true)).toEqual(['m1']);
  });

  it('replaceAllでなければ、同じ区分のほかの料理は残す', () => {
    expect(cycleDish(['g1', 'g2'], ['g1', 'g2', 'g3'], isRice, false)).toEqual(['g2', 'g3']);
    expect(cycleDish(['g1', 'g2'], ['g1', 'g2', 'g3'], isRice, true)).toEqual(['g3']);
  });
});

describe('区分の過不足', () => {
  const foods: Ingredient[] = [
    { id: 'apple', name: 'りんご', category: '緑' },
    { id: 'thigh', name: '鶏もも肉', category: '赤' },
    { id: 'kakina', name: 'かき菜', category: '緑' },
    { id: 'yogurt', name: 'ヨーグルト', category: '赤' },
  ];
  const foodMap = new Map(foods.map((i) => [i.id, i]));

  it('果物ごとにヨーグルトとのセットを候補にし、登録済みの果物は出さない', () => {
    const suggestions = getFruitYogurtSuggestions(foods, []);
    expect(suggestions.map((r) => r.name)).toEqual(['りんごヨーグルト']);
    expect(suggestions[0].items.map((i) => i.ingredientId)).toEqual(['apple', 'yogurt']);
    expect(getFruitYogurtSuggestions(foods, suggestions)).toEqual([]);
    expect(getFruitYogurtSuggestions(foods.slice(0, 3), [])).toEqual([]);
  });

  it('足りない区分を返し、区分のわからない料理があるときは返さない', () => {
    const recipes = new Map<string, Recipe>([
      ['r', { id: 'r', name: '軟飯', items: [] }],
      ['x', { id: 'x', name: 'ハンバーグ', items: [] }],
    ]);
    const missing = (...keys: string[]) =>
      getMissingRoles(keys, (key) => getDishRole(key, recipes, foodMap, []));
    expect(missing('recipe:r', 'food:apple')).toEqual(['メイン', 'スープ']);
    expect(missing('recipe:r', 'food:thigh')).toEqual(['メイン', 'スープ', '果物・ヨーグルト']);
    expect(missing('recipe:r', 'recipe:x')).toEqual([]);
    expect(missing()).toHaveLength(4);
  });
});

describe('この回だけのメニュー', () => {
  const entries = createOneTimeEntries('市販の煮物', 'メイン', ['tofu']);
  const [key] = getDishKeys(entries, new Map());

  it('マスタになくても、選んだ区分の1品として数える', () => {
    expect(getDishRole(key, new Map(), new Map(), entries)).toBe('メイン');
  });

  it('その区分には、自動で別の料理を足さない', () => {
    const slot = slots[0];
    const menu = arrangeWeekMenu(
      [slot],
      new Map([[slot.id, [key]]]),
      new Map<MealRole, string[]>([['メイン', ['recipe:x']], ['スープ', ['recipe:y']]]),
      (k) => (k === 'recipe:y' ? 'スープ' : 'メイン'),
      () => true,
    );
    expect(menu.get(slot.id)).toEqual([key, 'recipe:y']);
  });

  it('下書きに残っていれば、献立から消えも増えもしない', () => {
    const slot = slots[0];
    const changes = (keys: string[]) =>
      getMenuChanges([slot], new Map([[slot.id, keys]]), () => entries, new Map(), new Map());
    expect(changes([key])).toEqual([]);
    expect(changes([])[0].removedEntryIds).toEqual(entries.map((e) => e.id));
  });
});

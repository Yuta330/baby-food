import { describe, expect, it } from 'vitest';
import { appDataReducer } from '../../src/context/AppDataContext';
import type { AppData, CookedDish, PlanEntry } from '../../src/types';
import { getCookedStatus } from '../../src/utils/cooked';

const WEEK = '2026-12-28';
const SUNDAY = '2026-12-27';
const cooked = (id: string, count: number, date = SUNDAY): CookedDish => ({
  id,
  recipeId: 'soup',
  count,
  date,
});
const state = (...cookedDishes: CookedDish[]): AppData => ({
  ingredients: [],
  weekPlans: [],
  settings: {},
  recipes: [{ id: 'soup', name: 'トマトスープ', items: [] }],
  cookedDishes,
});
/** 食材が2つの料理。2つでも1食と数える */
const dish = (group: string): PlanEntry[] =>
  ['a', 'b'].map((ingredientId) => ({
    id: group + ingredientId,
    ingredientId,
    recipeId: 'soup',
    recipeGroupId: group,
  }));
const add = (data: AppData, date: string, entries: PlanEntry[]) =>
  appDataReducer(data, { type: 'ADD_ENTRIES', weekStartDate: WEEK, date, mealIndex: 0, entries });
const status = (data: AppData, today = WEEK, until?: string) =>
  getCookedStatus(data.cookedDishes, data.weekPlans, today, until).get('soup');
const cookedIdsOn = (data: AppData, date: string) =>
  data.weekPlans[0].days.find((d) => d.date === date)!.meals[0].entries.map((e) => e.cookedId);

describe('作った料理の割り当て', () => {
  it('食事に入れると減り、外すと戻る', () => {
    const added = add(state(cooked('c', 3)), WEEK, dish('g1'));
    expect(status(added)).toEqual({ left: 2, cookedOn: SUNDAY, planned: 1 });
    const removed = appDataReducer(added, {
      type: 'UPDATE_RECIPE_GROUP',
      entries: [],
      weekStartDate: WEEK,
      date: WEEK,
      mealIndex: 0,
      recipeGroupId: 'g1',
    });
    expect(status(removed)).toEqual({ left: 3, cookedOn: SUNDAY, planned: 0 });
  });

  it('古いものから割り当て、作った数を超えた分は割り当てない', () => {
    let data = state(cooked('new', 1, '2026-12-28'), cooked('old', 1));
    data = add(data, '2026-12-28', dish('g1'));
    expect(status(data)).toMatchObject({ left: 1, cookedOn: '2026-12-28' });
    data = add(data, '2026-12-29', dish('g2'));
    data = add(data, '2026-12-30', dish('g3'));
    expect(cookedIdsOn(data, '2026-12-28')).toEqual(['old', 'old']);
    expect(cookedIdsOn(data, '2026-12-29')).toEqual(['new', 'new']);
    expect(cookedIdsOn(data, '2026-12-30')).toEqual([undefined, undefined]);
    expect(status(data)?.left).toBe(0);
  });

  it('複製した食事に付いている前の割り当ては引き継がない', () => {
    const copied = dish('g1').map((e) => ({ ...e, cookedId: 'c' }));
    expect(cookedIdsOn(add(state(cooked('c', 0)), WEEK, copied), WEEK)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('食べた分は手元の数から減り、あと入れられる数は変わらない', () => {
    let data = add(state(cooked('c', 5)), WEEK, dish('g1'));
    data = add(data, '2026-12-30', dish('g2'));
    expect(status(data, WEEK)).toMatchObject({ left: 3, planned: 2 });
    expect(status(data, '2026-12-29')).toMatchObject({ left: 3, planned: 1 });
    expect(status(data, '2026-12-31')).toMatchObject({ left: 3, planned: 0 });
  });

  it('食べ終えた料理も、週の初めから見れば使用中', () => {
    const data = add(state(cooked('c', 1)), WEEK, dish('g1'));
    expect(status(data, '2026-12-30')).toMatchObject({ left: 0, planned: 0 });
    expect(status(data, WEEK)).toMatchObject({ left: 0, planned: 1 });
  });

  it('作る前の日の食事には割り当てない', () => {
    const data = add(state(cooked('c', 1, '2026-12-30')), WEEK, dish('g1'));
    expect(status(data)?.left).toBe(1);
    expect(status(data, WEEK, WEEK)).toBeUndefined();
  });

  it('1週間の献立の保存では、外した分も使って割り当てる', () => {
    const before = add(state(cooked('c', 1)), WEEK, dish('g1'));
    const after = appDataReducer(before, {
      type: 'UPDATE_WEEK_MENU',
      weekStartDate: WEEK,
      changes: [
        { date: '2026-12-29', mealIndex: 0, removedEntryIds: [], addedEntries: dish('g2') },
        { date: WEEK, mealIndex: 0, removedEntryIds: ['g1a', 'g1b'], addedEntries: [] },
      ],
    });
    expect(cookedIdsOn(after, '2026-12-29')).toEqual(['c', 'c']);
  });
});

describe('SET_COOKED_LEFT', () => {
  const setLeft = (data: AppData, left: number) =>
    appDataReducer(data, { type: 'SET_COOKED_LEFT', recipeId: 'soup', left });

  it('割り当て済みの分を保ったまま、残りを直す', () => {
    const data = add(state(cooked('old', 3), cooked('new', 2, WEEK)), WEEK, dish('g1'));
    expect(setLeft(data, 1).cookedDishes.map((c) => c.count)).toEqual([1, 1]);
    expect(setLeft(data, 6).cookedDishes.map((c) => c.count)).toEqual([3, 4]);
    expect(status(setLeft(data, 0))?.left).toBe(0);
  });
});

describe('DELETE_RECIPE', () => {
  it('削除した料理の作った記録も消す', () => {
    expect(
      appDataReducer(state(cooked('c', 3)), { type: 'DELETE_RECIPE', id: 'soup' }).cookedDishes,
    ).toEqual([]);
  });
});

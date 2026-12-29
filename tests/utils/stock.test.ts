import { describe, expect, it } from 'vitest';
import { appDataReducer } from '../../src/context/AppDataContext';
import type { Recipe, WeekPlan } from '../../src/types';
import {
  getRemainingStocks,
  getShortage,
  getStocksBeforeCooking,
  getWeekServings,
  getWeekStocks,
} from '../../src/utils/stock';

const WEEK = '2026-12-21';
const NEXT_WEEK = '2026-12-28';
const soup = (count: number, date: string): Recipe => ({
  id: 'soup',
  name: 'トマトスープ',
  items: [],
  stock: { count, date },
});
/** 指定した日に1食ずつトマトスープを入れた献立 */
const plans = (...dates: string[]): WeekPlan[] => [
  {
    weekStartDate: WEEK,
    days: dates.map((date) => ({
      date,
      meals: [
        {
          id: date,
          // 食材が2つでも1食と数える
          entries: ['a', 'b'].map((ingredientId) => ({
            id: date + ingredientId,
            ingredientId,
            recipeId: 'soup',
            recipeGroupId: `g${date}`,
          })),
        },
      ],
    })),
  },
];
const remaining = (recipe: Recipe, weekPlans: WeekPlan[], today: string) =>
  getRemainingStocks([recipe], weekPlans, today).get('soup');
const weekStock = (recipe: Recipe, weekPlans: WeekPlan[], week: string, today: string) =>
  getWeekStocks([recipe], weekPlans, week, today).get('soup');

describe('getRemainingStocks', () => {
  const menu = plans('2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23');

  it('記録した日から昨日までの献立の分が減り、今日の分はまだ減らない', () => {
    expect(remaining(soup(5, '2026-12-21'), menu, '2026-12-21')).toBe(5);
    expect(remaining(soup(5, '2026-12-21'), menu, '2026-12-22')).toBe(4);
    expect(remaining(soup(5, '2026-12-21'), menu, '2026-12-30')).toBe(2);
  });

  it('0より小さくならない', () => {
    expect(remaining(soup(1, '2026-12-20'), menu, '2026-12-30')).toBe(0);
  });

  it('数を記録していない料理は含まない', () => {
    expect(getRemainingStocks([{ id: 'soup', name: '', items: [] }], menu, '2026-12-22').size).toBe(0);
  });
});

describe('getWeekStocks', () => {
  it('先の週では、その週が始まるまでに食べる分も引く', () => {
    const menu = plans('2026-12-26', '2026-12-27', '2026-12-28');
    expect(weekStock(soup(5, '2026-12-26'), menu, NEXT_WEEK, '2026-12-26')?.left).toBe(3);
  });

  it('終わった週は空', () => {
    expect(weekStock(soup(5, WEEK), [], WEEK, NEXT_WEEK)).toBeUndefined();
    expect(getWeekServings(plans(WEEK), WEEK, NEXT_WEEK).size).toBe(0);
  });
});

describe('getShortage', () => {
  it('残りより多く献立に入れた分を返す', () => {
    const menu = plans('2026-12-22', '2026-12-23', '2026-12-24');
    const stock = weekStock(soup(2, '2026-12-22'), menu, WEEK, '2026-12-22');
    expect(getShortage(stock, getWeekServings(menu, WEEK, '2026-12-22').get('soup')!)).toBe(1);
    expect(getShortage(stock, 2)).toBe(0);
    expect(getShortage(undefined, 9)).toBe(0);
  });

  it('残りがない料理は、その週の分を作った後だけ知らせる', () => {
    const today = '2026-12-22';
    expect(getShortage(weekStock(soup(0, '2026-12-20'), [], WEEK, today), 2)).toBe(2);
    expect(getShortage(weekStock(soup(0, '2026-12-01'), [], WEEK, today), 2)).toBe(0);
    expect(getShortage(weekStock(soup(0, '2026-12-20'), [], NEXT_WEEK, today), 2)).toBe(0);
  });
});

describe('getStocksBeforeCooking', () => {
  const menu = plans('2026-12-27', '2026-12-28');
  const before = (recipe: Recipe, week: string, today: string) =>
    getStocksBeforeCooking([recipe], menu, week, today).get('soup');
  const untracked: Recipe = { id: 'soup', name: '', items: [] };

  it('次の週の分を作るときは、それまでに食べる分を手元にあるとみなす', () => {
    expect(before(untracked, NEXT_WEEK, '2026-12-27')).toBe(1);
    expect(before(soup(3, '2026-12-27'), NEXT_WEEK, '2026-12-27')).toBe(3);
  });

  it('今の週の分を作るときは、今日の分も新しく作った中から食べる', () => {
    expect(before(untracked, NEXT_WEEK, NEXT_WEEK)).toBe(0);
  });
});

describe('SET_RECIPE_STOCKS', () => {
  it('指定した料理の数だけを、その日の数として記録する', () => {
    const other: Recipe = { id: 'rice', name: '軟飯', items: [] };
    const state = {
      ingredients: [],
      weekPlans: [],
      settings: {},
      recipes: [soup(1, WEEK), other],
    };
    const next = appDataReducer(state, {
      type: 'SET_RECIPE_STOCKS',
      counts: new Map([['soup', 6]]),
      date: NEXT_WEEK,
    });
    expect(next.recipes).toEqual([soup(6, NEXT_WEEK), other]);
  });
});

import { describe, expect, it } from 'vitest';
import type { Ingredient, WeekPlan } from '../../src/types';
import {
  getEffectiveFirstTriedDateMap,
  hasNoPastRecord,
  migrateFirstTriedDate,
} from '../../src/utils/ingredientHistory';

function ingredient(id: string, overrides: Partial<Ingredient> = {}): Ingredient {
  return { id, name: id, category: '赤', ...overrides };
}

function weekPlanWithEntry(weekStartDate: string, date: string, ingredientId: string): WeekPlan {
  return {
    weekStartDate,
    days: [
      {
        date,
        meals: [{ id: 'm1', entries: [{ id: 'e1', ingredientId, grams: 10 }] }],
      },
    ],
  };
}

describe('getEffectiveFirstTriedDateMap', () => {
  it('食べたことがある食材は、献立より前に食べたものとして扱う', () => {
    const ingredients = [ingredient('a', { tried: true })];
    const weekPlans = [weekPlanWithEntry('2026-07-20', '2026-07-21', 'a')];
    const date = getEffectiveFirstTriedDateMap(ingredients, weekPlans).get('a');
    expect(date! < '2026-07-20').toBe(true);
    expect(hasNoPastRecord(date, '2026-07-20')).toBe(false);
  });

  it('チェックがなければ週プラン全体(過去・未来問わず)から最短日を採用する', () => {
    const ingredients = [ingredient('a')];
    const weekPlans = [
      weekPlanWithEntry('2026-07-20', '2026-07-22', 'a'),
      weekPlanWithEntry('2026-07-13', '2026-07-15', 'a'),
    ];
    const result = getEffectiveFirstTriedDateMap(ingredients, weekPlans);
    expect(result.get('a')).toBe('2026-07-15');
  });

  it('記録が全くない食材はMapに含まれない', () => {
    const ingredients = [ingredient('a')];
    const result = getEffectiveFirstTriedDateMap(ingredients, []);
    expect(result.has('a')).toBe(false);
  });
});

describe('hasNoPastRecord', () => {
  it('undefinedはtrue', () => {
    expect(hasNoPastRecord(undefined, '2026-07-20')).toBe(true);
  });

  it('未来日はtrue', () => {
    expect(hasNoPastRecord('2026-07-21', '2026-07-20')).toBe(true);
  });

  it('当日はfalse', () => {
    expect(hasNoPastRecord('2026-07-20', '2026-07-20')).toBe(false);
  });

  it('過去日はfalse', () => {
    expect(hasNoPastRecord('2026-07-19', '2026-07-20')).toBe(false);
  });
});

describe('migrateFirstTriedDate', () => {
  const migrate = (overrides: object) =>
    migrateFirstTriedDate([ingredient('a', overrides)], '2026-07-20')[0];

  it('今日までの日付があれば、食べたことがあるとする', () => {
    expect(migrate({ firstTriedDate: '2026-07-20' })).toMatchObject({
      tried: true,
      firstTriedDate: '2026-07-20',
    });
  });

  it('未来の日付や日付のない食材、すでに選んである食材は変えない', () => {
    expect(migrate({ firstTriedDate: '2026-07-21' }).tried).toBeUndefined();
    expect(migrate({}).tried).toBeUndefined();
    expect(migrate({ firstTriedDate: '2026-07-01', tried: false }).tried).toBe(false);
  });
});

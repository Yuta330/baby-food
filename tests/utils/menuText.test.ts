import { describe, expect, it } from 'vitest';
import type { Ingredient, PlanEntry, Recipe } from '../../src/types';
import { getWeekDates } from '../../src/utils/date';
import { formatDayMenu, formatWeekMenu } from '../../src/utils/menuText';

const ingredients = new Map<string, Ingredient>([
  ['rice', { id: 'rice', name: '米', category: '黄' }],
  ['tomato', { id: 'tomato', name: 'トマト', category: '緑' }],
]);
const recipes = new Map<string, Recipe>([
  ['soup', { id: 'soup', name: 'トマトスープ', items: [] }],
  ['gohan', { id: 'gohan', name: '軟飯', items: [] }],
]);
const entry = (id: string, ingredientId: string, recipeId?: string): PlanEntry => ({
  id,
  ingredientId,
  ...(recipeId && { recipeId, recipeGroupId: `g-${id}` }),
});
const format = (...meals: PlanEntry[][]) =>
  formatDayMenu(
    { date: '2026-12-28', meals: meals.map((entries, i) => ({ id: `${i}`, entries })) },
    '月',
    recipes,
    ingredients,
  );

describe('formatDayMenu', () => {
  it('料理を区分の順に並べ、単品の食材を後ろに載せる', () => {
    expect(
      format([entry('1', 'tomato'), entry('2', 'tomato', 'soup'), entry('3', 'rice', 'gohan')]),
    ).toBe('12月28日(月)の離乳食\n1食目: 軟飯、トマトスープ、トマト');
  });

  it('作った料理が混ざっていても、区分の順は変えない', () => {
    expect(
      format([{ ...entry('1', 'tomato', 'soup'), cookedId: 'c' }, entry('2', 'rice', 'gohan')]),
    ).toContain('1食目: 軟飯、トマトスープ');
  });

  it('献立の入っていない食事は省く', () => {
    expect(format([], [entry('1', 'rice', 'gohan')])).toBe('12月28日(月)の離乳食\n2食目: 軟飯');
  });

  it('削除した料理は残した名前で載せる', () => {
    expect(format([{ ...entry('1', 'rice', 'gone'), recipeName: 'しらすご飯' }])).toContain(
      '1食目: しらすご飯',
    );
  });

  it('1食も入っていなければ空文字', () => {
    expect(format([], [])).toBe('');
    expect(formatDayMenu(undefined, '月', recipes, ingredients)).toBe('');
  });
});

describe('formatWeekMenu', () => {
  const week = (menus: Record<string, PlanEntry[]>) => ({
    weekStartDate: '2026-12-28',
    days: getWeekDates('2026-12-28').map((date) => ({
      date,
      meals: [{ id: date, entries: menus[date] ?? [] }],
    })),
  });

  it('献立のある日だけを、日付の順に並べる', () => {
    expect(
      formatWeekMenu(
        week({
          '2026-12-28': [entry('2', 'tomato', 'soup'), entry('1', 'rice', 'gohan')],
          '2027-01-03': [entry('3', 'rice', 'gohan')],
        }),
        recipes,
        ingredients,
      ),
    ).toBe(
      '12月28日〜1月3日の離乳食\n\n■12月28日(月)\n1食目: 軟飯、トマトスープ\n\n■1月3日(日)\n1食目: 軟飯',
    );
  });

  it('1食も入っていなければ空文字', () => {
    expect(formatWeekMenu(week({}), recipes, ingredients)).toBe('');
    expect(formatWeekMenu(undefined, recipes, ingredients)).toBe('');
  });
});

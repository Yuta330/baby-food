import type { FoodCategory, Ingredient, Recipe, WeekPlan } from '../types';
import { FOOD_CATEGORIES } from '../types';
import { isDateInWeek } from './date';
import { resolveRecipeName, splitMealEntries } from './mealEntries';

export interface SummaryRow {
  ingredientId: string;
  name: string;
  category: FoodCategory;
  count: number; // 入っている食事の数
  dates: string[]; // 登場する日(昇順、重複なし)
  isFirstThisWeek: boolean;
}

export function summarizeWeek(
  weekStartDate: string,
  weekPlan: WeekPlan | undefined,
  ingredients: Ingredient[],
  effectiveDates: Map<string, string>,
): SummaryRow[] {
  const totals = new Map<string, { count: number; dates: string[] }>();
  for (const day of weekPlan?.days ?? []) {
    for (const meal of day.meals) {
      // 1食の中で複数の料理に入っていても1回と数える
      for (const id of new Set(meal.entries.map((e) => e.ingredientId))) {
        const total = totals.get(id) ?? { count: 0, dates: [] };
        total.count += 1;
        if (!total.dates.includes(day.date)) total.dates.push(day.date);
        totals.set(id, total);
      }
    }
  }

  const categoryOrder = new Map(FOOD_CATEGORIES.map((c, i) => [c, i]));

  return [...totals.entries()]
    .map(([ingredientId, total]) => {
      const ing = ingredients.find((i) => i.id === ingredientId);
      return {
        ingredientId,
        name: ing?.name ?? '(削除された食材)',
        category: ing?.category ?? '緑',
        ...total,
        isFirstThisWeek: isDateInWeek(effectiveDates.get(ingredientId), weekStartDate),
      };
    })
    .sort(
      (a, b) =>
        (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0) ||
        a.name.localeCompare(b.name, 'ja'),
    );
}

export interface DishSummaryRow {
  key: string;
  name: string;
  count: number;
  dates: string[]; // 登場した日(昇順、重複なし)
}

/** その週の献立に入っている料理と回数を、回数の多い順にまとめる */
export function summarizeWeekDishes(
  weekPlan: WeekPlan | undefined,
  recipes: Recipe[],
): DishSummaryRow[] {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const rows = new Map<string, DishSummaryRow>();
  for (const day of weekPlan?.days ?? []) {
    for (const meal of day.meals) {
      for (const group of splitMealEntries(meal.entries).groups) {
        const name = resolveRecipeName(group, recipeMap);
        const key = group.recipeId ?? name;
        const row = rows.get(key) ?? { key, name, count: 0, dates: [] };
        row.count += 1;
        if (!row.dates.includes(day.date)) row.dates.push(day.date);
        rows.set(key, row);
      }
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'),
  );
}

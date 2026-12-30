import type { FoodCategory, Ingredient, Recipe, RecipeRole, WeekPlan } from '../types';
import { FOOD_CATEGORIES, MEAL_ROLES, OTHER_ROLE } from '../types';
import { isDateInWeek } from './date';
import { hasIngredient, resolveRecipeName, splitMealEntries } from './mealEntries';
import { getGroupRole } from './weekMenu';

const SINGLE_USE = '単品'; // 料理にせず、そのまま入れた食材の使い道

export interface SummaryRow {
  ingredientId: string;
  name: string;
  category: FoodCategory;
  count: number; // 入っている食事の数
  uses: string[]; // 使う料理の名前(重複なし)
  isFirstThisWeek: boolean;
}

export function summarizeWeek(
  weekStartDate: string,
  weekPlan: WeekPlan | undefined,
  ingredients: Ingredient[],
  recipes: Recipe[],
  effectiveDates: Map<string, string>,
): SummaryRow[] {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const totals = new Map<string, { count: number; uses: Set<string> }>();
  for (const day of weekPlan?.days ?? []) {
    for (const meal of day.meals) {
      // 1食の中で複数の料理に入っていても1回と数える
      for (const id of new Set(meal.entries.filter(hasIngredient).map((e) => e.ingredientId))) {
        const total = totals.get(id) ?? { count: 0, uses: new Set() };
        total.count += 1;
        totals.set(id, total);
      }
      const { groups, singles } = splitMealEntries(meal.entries);
      for (const group of groups) {
        const name = resolveRecipeName(group, recipeMap);
        group.entries.forEach((e) => totals.get(e.ingredientId)?.uses.add(name));
      }
      singles.forEach((e) => totals.get(e.ingredientId)?.uses.add(SINGLE_USE));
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
        count: total.count,
        uses: [...total.uses],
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
  role: RecipeRole;
  count: number; // 入っている食事の数 = 作る食数
  isCooked: boolean; // 作った料理を割り当ててあるか
}

/** その週に作る料理と食数を、ご飯・メイン・スープ…の順、同じ種類では作った料理を先に、食数の多い順にまとめる */
export function summarizeWeekDishes(
  weekPlan: WeekPlan | undefined,
  recipes: Recipe[],
): DishSummaryRow[] {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const rows = new Map<string, DishSummaryRow>();
  for (const day of weekPlan?.days ?? []) {
    for (const meal of day.meals) {
      for (const group of splitMealEntries(meal.entries).groups) {
        if (!group.recipeId) continue; // 市販品など、この回だけのメニューは作らない
        const name = resolveRecipeName(group, recipeMap);
        const key = group.recipeId;
        const role = getGroupRole(group, recipeMap) ?? OTHER_ROLE;
        const row = rows.get(key) ?? { key, name, role, count: 0, isCooked: false };
        row.count += 1;
        row.isCooked ||= group.entries.some((e) => e.cookedId);
        rows.set(key, row);
      }
    }
  }
  const roleOrder: RecipeRole[] = [...MEAL_ROLES, OTHER_ROLE];
  return [...rows.values()].sort(
    (a, b) =>
      roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role) ||
      Number(b.isCooked) - Number(a.isCooked) ||
      b.count - a.count ||
      a.name.localeCompare(b.name, 'ja'),
  );
}

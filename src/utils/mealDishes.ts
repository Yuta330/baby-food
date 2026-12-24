import type { PlanEntry, Recipe } from '../types';

export const DELETED_RECIPE_NAME = '(削除された料理)';

/** 1食の中で「料理として追加」された1皿分のエントリのまとまり */
export interface MealDish {
  recipeGroupId: string;
  recipeId: string | undefined;
  entries: PlanEntry[];
  totalGrams: number;
}

export interface MealContents {
  dishes: MealDish[];
  singles: PlanEntry[]; // 料理に属さない、単品で追加された食材
}

/** 1食分のエントリを料理ごとのまとまりと単品の食材に分ける(並びは登場順) */
export function splitMealEntries(entries: PlanEntry[]): MealContents {
  const dishes = new Map<string, MealDish>();
  const singles: PlanEntry[] = [];
  for (const entry of entries) {
    if (!entry.recipeGroupId) {
      singles.push(entry);
      continue;
    }
    const dish = dishes.get(entry.recipeGroupId);
    if (dish) {
      dish.entries.push(entry);
      dish.totalGrams += entry.grams;
    } else {
      dishes.set(entry.recipeGroupId, {
        recipeGroupId: entry.recipeGroupId,
        recipeId: entry.recipeId,
        entries: [entry],
        totalGrams: entry.grams,
      });
    }
  }
  return { dishes: [...dishes.values()], singles };
}

/** 料理名の解決。マスタの現在の名前 > 削除時に残した名前 > 固定文言 */
export function resolveDishName(dish: MealDish, recipeMap: Map<string, Recipe>): string {
  const current = dish.recipeId ? recipeMap.get(dish.recipeId)?.name : undefined;
  return current ?? dish.entries.find((e) => e.recipeName)?.recipeName ?? DELETED_RECIPE_NAME;
}

/**
 * 追加済みの料理に入れる(または量を直した)食材のbaseGramsを求める。
 * 料理全体の量を後から変えても食材どうしの比率が保たれるよう、今の倍率で割り戻す。
 */
export function toBaseGrams(dishEntries: PlanEntry[], grams: number): number {
  const current = dishEntries.reduce((sum, e) => sum + e.grams, 0);
  const base = dishEntries.reduce((sum, e) => sum + (e.baseGrams ?? e.grams), 0);
  return current > 0 && base > 0 ? (grams * base) / current : grams;
}

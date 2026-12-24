import type { FoodCategory, Ingredient, PlanEntry } from '../types';
import { FOOD_CATEGORIES } from '../types';

export interface RecipeGroup {
  recipeGroupId: string;
  recipeId: string | undefined;
  entries: PlanEntry[];
}

/** 食材の食品群。食材が削除済みの場合は緑として扱う(週間サマリーと同じ) */
export function getEntryCategory(
  entry: PlanEntry,
  ingredientMap: Map<string, Ingredient>,
): FoodCategory {
  return ingredientMap.get(entry.ingredientId)?.category ?? '緑';
}

/** 1食分のエントリを、料理としてまとめて追加したグループと、個別に追加した食材に分ける */
export function splitMealEntries(entries: PlanEntry[]): {
  groups: RecipeGroup[];
  singles: PlanEntry[];
} {
  const groups = new Map<string, RecipeGroup>();
  const singles: PlanEntry[] = [];
  for (const entry of entries) {
    if (!entry.recipeGroupId) {
      singles.push(entry);
      continue;
    }
    const existing = groups.get(entry.recipeGroupId);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(entry.recipeGroupId, {
        recipeGroupId: entry.recipeGroupId,
        recipeId: entry.recipeId,
        entries: [entry],
      });
    }
  }
  return { groups: [...groups.values()], singles };
}

/** 赤→黄→緑の順に並べる。同じ食品群の中では追加した順を保つ */
export function sortByCategory(
  entries: PlanEntry[],
  ingredientMap: Map<string, Ingredient>,
): PlanEntry[] {
  const order = (entry: PlanEntry) =>
    FOOD_CATEGORIES.indexOf(getEntryCategory(entry, ingredientMap));
  return [...entries].sort((a, b) => order(a) - order(b));
}

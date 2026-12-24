import type { FoodCategory, Ingredient, PlanEntry, Recipe } from '../types';
import { FOOD_CATEGORIES } from '../types';

const DELETED_RECIPE_NAME = '(削除された料理)';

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

/** 料理名の解決。マスタの現在の名前 > 削除時に残した名前 > 固定文言 */
export function resolveRecipeName(
  group: Pick<RecipeGroup, 'recipeId' | 'entries'>,
  recipeMap: Map<string, Recipe>,
): string {
  const current = group.recipeId ? recipeMap.get(group.recipeId)?.name : undefined;
  return current ?? group.entries.find((e) => e.recipeName)?.recipeName ?? DELETED_RECIPE_NAME;
}

/**
 * 追加済みの料理に入れる(または量を直した)食材のbaseGramsを求める。
 * 料理全体の量を後から変えても食材どうしの比率が保たれるよう、今の倍率で割り戻す。
 */
export function toBaseGrams(groupEntries: PlanEntry[], grams: number): number {
  const current = groupEntries.reduce((sum, e) => sum + e.grams, 0);
  const base = groupEntries.reduce((sum, e) => sum + (e.baseGrams ?? e.grams), 0);
  return current > 0 && base > 0 ? (grams * base) / current : grams;
}

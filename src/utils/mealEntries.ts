import type { FoodCategory, Ingredient, PlanEntry, Recipe, WeekPlan } from '../types';
import { FOOD_CATEGORIES } from '../types';
import { createId } from './id';
import { getRecommendationStatus } from './ingredientRecommendation';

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

/** 料理を1皿分のエントリにする。マスタから削除済みの食材は除く */
export function createRecipeEntries(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
): PlanEntry[] {
  const recipeGroupId = createId();
  return recipe.items
    .filter((item) => ingredientMap.has(item.ingredientId))
    .map(({ ingredientId }) => ({
      id: createId(),
      ingredientId,
      recipeId: recipe.id,
      recipeGroupId,
    }));
}

/** 指定した日・食事の中身。まだ作られていない日は空 */
export function getMealEntries(
  weekPlans: WeekPlan[],
  date: string,
  mealIndex: number,
): PlanEntry[] {
  for (const week of weekPlans) {
    const day = week.days.find((d) => d.date === date);
    if (day) return day.meals[mealIndex]?.entries ?? [];
  }
  return [];
}

/**
 * 別の食事の内容を複製する。複製先にすでにある料理・食材と、月齢的に禁止の食材は除く。
 * 同じ食事に入れても元の料理と混ざらないよう、料理をまとめるidも振り直す。
 */
export function copyMealEntries(
  source: PlanEntry[],
  target: PlanEntry[],
  ingredientMap: Map<string, Ingredient>,
  ageMonths: number | null,
): PlanEntry[] {
  const existing = splitMealEntries(target);
  const recipeIds = new Set(existing.groups.map((g) => g.recipeId));
  const singleIds = new Set(existing.singles.map((e) => e.ingredientId));
  const { groups, singles } = splitMealEntries(source);
  return [
    ...groups
      .filter((g) => !g.recipeId || !recipeIds.has(g.recipeId))
      .flatMap((g) => {
        const recipeGroupId = createId();
        return g.entries.map((e) => ({ ...e, recipeGroupId }));
      }),
    ...singles.filter((e) => !singleIds.has(e.ingredientId)),
  ]
    .filter((e) => {
      const ingredient = ingredientMap.get(e.ingredientId);
      return !ingredient || getRecommendationStatus(ingredient, ageMonths) !== 'forbidden';
    })
    .map((e) => ({ ...e, id: createId() }));
}

import type { FoodCategory, Ingredient, PlanEntry, Recipe, RecipeRole, WeekPlan } from '../types';
import { FOOD_CATEGORIES } from '../types';
import { createId } from './id';
import { getRecommendationStatus } from './ingredientRecommendation';

const DELETED_RECIPE_NAME = '(削除された料理)';

export interface RecipeGroup {
  recipeGroupId: string;
  recipeId: string | undefined;
  entries: PlanEntry[];
}

/** 食材の食品群。食材が削除済みの場合は緑として扱う */
export function getEntryCategory(
  entry: PlanEntry,
  ingredientMap: Map<string, Ingredient>,
): FoodCategory {
  return ingredientMap.get(entry.ingredientId)?.category ?? '緑';
}

/** 食材を表すエントリか。この回だけのメニューの名前を持つエントリは食材ではない */
export const hasIngredient = (entry: PlanEntry): boolean => entry.ingredientId !== '';

/** 入っている食材の食品群 */
export function getPresentCategories(
  entries: PlanEntry[],
  ingredientMap: Map<string, Ingredient>,
): Set<FoodCategory> {
  return new Set(entries.filter(hasIngredient).map((e) => getEntryCategory(e, ingredientMap)));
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

/** 食材を赤→黄→緑の順に並べる。同じ食品群の中では追加した順を保つ */
export function sortByCategory(
  entries: PlanEntry[],
  ingredientMap: Map<string, Ingredient>,
): PlanEntry[] {
  const order = (entry: PlanEntry) =>
    FOOD_CATEGORIES.indexOf(getEntryCategory(entry, ingredientMap));
  return entries.filter(hasIngredient).sort((a, b) => order(a) - order(b));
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

/**
 * 料理マスタに登録しない、この回だけのメニューを1皿分のエントリにする。
 * 食材がわからなくても入れられるよう、名前と区分は食材のない先頭のエントリに持たせる。
 */
export function createOneTimeEntries(
  name: string,
  role: RecipeRole,
  ingredientIds: string[],
): PlanEntry[] {
  const recipeGroupId = createId();
  return [
    { id: createId(), ingredientId: '', recipeName: name, recipeRole: role, recipeGroupId },
    ...ingredientIds.map((ingredientId) => ({ id: createId(), ingredientId, recipeGroupId })),
  ];
}

/**
 * 献立に入れた料理の食材を、この食事だけ選び直す。残す食材のエントリには触れず、
 * 加える食材には、料理や作った料理とのつながりを引き継ぐ。
 */
export function setGroupIngredients(
  group: RecipeGroup,
  ingredientIds: ReadonlySet<string>,
): PlanEntry[] {
  const { recipeId, recipeName, cookedId } = group.entries[0];
  const current = new Set(group.entries.map((e) => e.ingredientId));
  return [
    ...group.entries.filter((e) => !hasIngredient(e) || ingredientIds.has(e.ingredientId)),
    ...[...ingredientIds]
      .filter((id) => !current.has(id))
      .map((ingredientId) => ({
        id: createId(),
        ingredientId,
        recipeId,
        recipeName,
        cookedId,
        recipeGroupId: group.recipeGroupId,
      })),
  ];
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
  // この回だけのメニューにはrecipeIdがないので、名前で見分ける
  const getKey = (g: RecipeGroup) => g.recipeId ?? `name:${resolveRecipeName(g, new Map())}`;
  const existingKeys = new Set(existing.groups.map(getKey));
  const singleIds = new Set(existing.singles.map((e) => e.ingredientId));
  const { groups, singles } = splitMealEntries(source);
  return [
    ...groups
      .filter((g) => !existingKeys.has(getKey(g)))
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

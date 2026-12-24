import type { Ingredient, Recipe, WeekPlan } from '../types';
import { getRecommendationStatus } from './ingredientRecommendation';
import { splitMealEntries } from './mealEntries';

export interface RecipeUsage {
  count: number;
  lastDate: string; // 'YYYY-MM-DD'
}

/** 料理ごとの食べた回数と最後に食べた日。today以前の献立だけを数える */
export function getRecipeUsageMap(weekPlans: WeekPlan[], today: string): Map<string, RecipeUsage> {
  const usage = new Map<string, RecipeUsage>();
  for (const week of weekPlans) {
    for (const day of week.days) {
      if (day.date > today) continue;
      for (const meal of day.meals) {
        for (const { recipeId } of splitMealEntries(meal.entries).groups) {
          if (!recipeId) continue;
          const current = usage.get(recipeId);
          usage.set(recipeId, {
            count: (current?.count ?? 0) + 1,
            lastDate: current && current.lastDate > day.date ? current.lastDate : day.date,
          });
        }
      }
    }
  }
  return usage;
}

export interface RecipeCautions {
  forbidden: Ingredient[]; // 月齢的に禁止(追加不可)
  notYetRecommended: Ingredient[]; // 推奨月齢より前
  firstTime: Ingredient[]; // dateの時点でまだ食べたことがない
}

/** 料理をdateの献立に入れるときに注意が必要な食材を洗い出す。削除済みの食材は無視する */
export function getRecipeCautions(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  effectiveDates: Map<string, string>,
  ageMonths: number | null,
  date: string,
): RecipeCautions {
  const cautions: RecipeCautions = { forbidden: [], notYetRecommended: [], firstTime: [] };
  for (const id of new Set(recipe.items.map((item) => item.ingredientId))) {
    const ingredient = ingredientMap.get(id);
    if (!ingredient) continue;
    const status = getRecommendationStatus(ingredient, ageMonths);
    if (status !== 'recommended') cautions[status].push(ingredient);
    const firstDate = effectiveDates.get(id);
    if (!firstDate || firstDate >= date) cautions.firstTime.push(ingredient);
  }
  return cautions;
}

/** 料理名か食材名に検索語を含む料理を、最近食べた順(未使用は末尾で元の順)に返す */
export function searchRecipes(
  recipes: Recipe[],
  query: string,
  ingredientMap: Map<string, Ingredient>,
  usage: Map<string, RecipeUsage>,
): Recipe[] {
  const normalize = (text: string) => text.normalize('NFKC').toLowerCase();
  const keyword = normalize(query.trim());
  const lastDate = (recipe: Recipe) => usage.get(recipe.id)?.lastDate ?? '';
  return recipes
    .filter(
      (recipe) =>
        normalize(recipe.name).includes(keyword) ||
        recipe.items.some((item) =>
          normalize(ingredientMap.get(item.ingredientId)?.name ?? '').includes(keyword),
        ),
    )
    .sort((a, b) => {
      const [dateA, dateB] = [lastDate(a), lastDate(b)];
      return dateA === dateB ? 0 : dateA < dateB ? 1 : -1;
    });
}

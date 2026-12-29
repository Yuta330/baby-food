import type { DayPlan, Ingredient, Recipe, RecipeRole } from '../types';
import { MEAL_LABELS, MEAL_ROLES, OTHER_ROLE } from '../types';
import { formatMonthDay } from './date';
import { resolveRecipeName, splitMealEntries } from './mealEntries';
import { getRecipeRole } from './weekMenu';

const ROLE_ORDER: RecipeRole[] = [...MEAL_ROLES, OTHER_ROLE];

/**
 * 1日の献立を、LINEなどで送る文章にする。料理はご飯・メイン・スープ…の順、
 * 料理にせず入れた食材はその後に並べる。献立の入っていない食事は省き、1食もなければ空文字。
 */
export function formatDayMenu(
  day: DayPlan | undefined,
  dayLabel: string,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
): string {
  const lines = (day?.meals ?? []).flatMap((meal, mealIndex) => {
    if (meal.entries.length === 0) return [];
    const { groups, singles } = splitMealEntries(meal.entries);
    const dishes = groups
      .map((group) => {
        const name = resolveRecipeName(group, recipeMap);
        const role = getRecipeRole(recipeMap.get(group.recipeId ?? '') ?? { name }) ?? OTHER_ROLE;
        return { name, order: ROLE_ORDER.indexOf(role) };
      })
      .sort((a, b) => a.order - b.order)
      .map((dish) => dish.name);
    const foods = singles.map(
      (e) => ingredientMap.get(e.ingredientId)?.name ?? '(削除された食材)',
    );
    return [`${MEAL_LABELS[mealIndex]}: ${[...dishes, ...foods].join('、')}`];
  });
  if (!day || lines.length === 0) return '';
  return [`${formatMonthDay(day.date)}(${dayLabel})の離乳食`, ...lines].join('\n');
}

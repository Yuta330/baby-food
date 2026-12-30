import type { DayPlan, Ingredient, Recipe } from '../types';
import { MEAL_LABELS } from '../types';
import { formatMonthDay } from './date';
import { resolveRecipeName, splitMealEntries } from './mealEntries';
import { sortGroups } from './weekMenu';

/**
 * 1日の献立を、LINEなどで送る文章にする。料理は画面と同じ順、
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
    const dishes = sortGroups(groups, recipeMap).map((g) => resolveRecipeName(g, recipeMap));
    const foods = singles.map(
      (e) => ingredientMap.get(e.ingredientId)?.name ?? '(削除された食材)',
    );
    return [`${MEAL_LABELS[mealIndex]}: ${[...dishes, ...foods].join('、')}`];
  });
  if (!day || lines.length === 0) return '';
  return [`${formatMonthDay(day.date)}(${dayLabel})の離乳食`, ...lines].join('\n');
}

import type { DayPlan, Ingredient, Recipe, WeekPlan } from '../types';
import { MEAL_LABELS } from '../types';
import { formatMonthDay, formatWeekRange, getDayLabel } from './date';
import { resolveRecipeName, splitMealEntries } from './mealEntries';
import { sortGroups } from './weekMenu';

/** 1日の献立を、食事ごとに1行ずつ並べる。料理は画面と同じ順、料理にせず入れた食材はその後 */
function getMealLines(
  day: DayPlan | undefined,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
): string[] {
  return (day?.meals ?? []).flatMap((meal, mealIndex) => {
    if (meal.entries.length === 0) return [];
    const { groups, singles } = splitMealEntries(meal.entries);
    const dishes = sortGroups(groups, recipeMap).map((g) => resolveRecipeName(g, recipeMap));
    const foods = singles.map(
      (e) => ingredientMap.get(e.ingredientId)?.name ?? '(削除された食材)',
    );
    return [`${MEAL_LABELS[mealIndex]}: ${[...dishes, ...foods].join('、')}`];
  });
}

/** 1日の献立を、LINEなどで送る文章にする。献立のない食事は省き、1食もなければ空文字 */
export function formatDayMenu(
  day: DayPlan | undefined,
  dayLabel: string,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
): string {
  const lines = getMealLines(day, recipeMap, ingredientMap);
  if (!day || lines.length === 0) return '';
  return [`${formatMonthDay(day.date)}(${dayLabel})の離乳食`, ...lines].join('\n');
}

/** 1週間の献立を、LINEなどで送る文章にする。献立のない日は省き、1食もなければ空文字 */
export function formatWeekMenu(
  weekPlan: WeekPlan | undefined,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
): string {
  if (!weekPlan) return '';
  const { weekStartDate } = weekPlan;
  const days = weekPlan.days.flatMap((day) => {
    const lines = getMealLines(day, recipeMap, ingredientMap);
    if (lines.length === 0) return [];
    const title = `■${formatMonthDay(day.date)}(${getDayLabel(day.date, weekStartDate)})`;
    return [[title, ...lines].join('\n')];
  });
  if (days.length === 0) return '';
  return [`${formatWeekRange(weekStartDate)}の離乳食`, ...days].join('\n\n');
}

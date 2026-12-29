import type { Recipe, WeekPlan } from '../types';
import { addDays } from './date';
import { splitMealEntries } from './mealEntries';

export interface WeekStock {
  left: number; // その週に使える食数。先の週なら、その週が始まるまでに食べる分を引いた数
  isCurrent: boolean; // その週に向けて作った数が、もう記録されているはずか
}

/** from以降、until(含まない)より前の献立に、料理ごとに何食入っているか */
export function countServings(
  weekPlans: WeekPlan[],
  from: string,
  until?: string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const day of weekPlans.flatMap((week) => week.days)) {
    if (day.date < from || (until && day.date >= until)) continue;
    for (const { recipeId } of day.meals.flatMap((meal) => splitMealEntries(meal.entries).groups)) {
      if (recipeId) counts.set(recipeId, (counts.get(recipeId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * 料理の今の残り数。記録した日から昨日までの献立は、そのとおり食べたとみなして引く。
 * 今日の分は日付が変わったときに引く。数を記録していない料理は含まない。
 */
export function getRemainingStocks(
  recipes: Recipe[],
  weekPlans: WeekPlan[],
  today: string,
): Map<string, number> {
  const servingsByDate = new Map<string, Map<string, number>>(); // 同じ日の記録はまとめて数える
  return new Map(
    recipes.flatMap(({ id, stock }) => {
      if (!stock) return [];
      const eaten =
        servingsByDate.get(stock.date) ?? countServings(weekPlans, stock.date, today);
      servingsByDate.set(stock.date, eaten);
      return [[id, Math.max(0, stock.count - (eaten.get(id) ?? 0))]];
    }),
  );
}

/** 表示中の週でこれから用意する食数の範囲。終わった週はnull */
function getOpenRange(weekStartDate: string, today: string): { from: string; until: string } | null {
  const until = addDays(weekStartDate, 7);
  if (until <= today) return null;
  return { from: weekStartDate > today ? weekStartDate : today, until };
}

/** その週の、今日以降の献立に入っている食数 */
export function getWeekServings(
  weekPlans: WeekPlan[],
  weekStartDate: string,
  today: string,
): Map<string, number> {
  const range = getOpenRange(weekStartDate, today);
  return range ? countServings(weekPlans, range.from, range.until) : new Map();
}

/** 数を記録した料理が、その週にあと何食分使えるか。終わった週は空 */
export function getWeekStocks(
  recipes: Recipe[],
  weekPlans: WeekPlan[],
  weekStartDate: string,
  today: string,
): Map<string, WeekStock> {
  const range = getOpenRange(weekStartDate, today);
  if (!range) return new Map();
  const remaining = getRemainingStocks(recipes, weekPlans, today);
  const before = countServings(weekPlans, today, range.from);
  return new Map(
    recipes.flatMap(({ id, stock }) => {
      if (!stock) return [];
      const left = Math.max(0, remaining.get(id)! - (before.get(id) ?? 0));
      const isCurrent = weekStartDate <= today && stock.date >= addDays(weekStartDate, -7);
      return [[id, { left, isCurrent }]];
    }),
  );
}

/**
 * その週のために作った数を足す前の、今ある食数。その週が始まるまでに食べる分は、
 * 数を記録していなくても手元にあるものを食べるとみなし、新しく作った分からは引かない。
 */
export function getStocksBeforeCooking(
  recipes: Recipe[],
  weekPlans: WeekPlan[],
  weekStartDate: string,
  today: string,
): Map<string, number> {
  const remaining = getRemainingStocks(recipes, weekPlans, today);
  const before = countServings(weekPlans, today, weekStartDate);
  return new Map(
    recipes.map(({ id }) => [id, Math.max(remaining.get(id) ?? 0, before.get(id) ?? 0)]),
  );
}

/**
 * 献立に入れた食数に対して、残りが何食分足りないか。
 * 食べきった料理をこれから新しく作る場合まで知らせないよう、残り0は作った後の週だけ数える。
 */
export function getShortage(stock: WeekStock | undefined, servings: number): number {
  if (!stock || (stock.left === 0 && !stock.isCurrent)) return 0;
  return Math.max(0, servings - stock.left);
}

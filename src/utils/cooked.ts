import type { CookedDish, PlanEntry, WeekPlan } from '../types';
import { splitMealEntries } from './mealEntries';

export interface CookedStatus {
  left: number; // まだ割り当てていない食数
  cookedOn: string; // 残っている中で一番古いもの(残っていなければ最後)を作った日
  planned: number; // since以降の食事に割り当てた食数。sinceが今日なら、left+plannedが手元にある数になる
}

/** 作った料理(CookedDish.id)ごとの、割り当てた食事の日付 */
function getAssignedDates(weekPlans: WeekPlan[]): Map<string, string[]> {
  const dates = new Map<string, string[]>();
  for (const day of weekPlans.flatMap((week) => week.days)) {
    for (const group of day.meals.flatMap((meal) => splitMealEntries(meal.entries).groups)) {
      const id = group.entries.find((e) => e.cookedId)?.cookedId;
      if (id) dates.set(id, [...(dates.get(id) ?? []), day.date]);
    }
  }
  return dates;
}

const sortByDate = (cookedDishes: CookedDish[]) =>
  [...cookedDishes].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

/**
 * 作った料理の状況を料理ごとにまとめる。sinceには今日を渡すが、今週の献立を編集するときは
 * 週の初めを渡す(週の途中で割り当てた分を食べ終えても、作った数を超えないようにする)。
 * untilを指定すると、その日までに作ったものだけを数える
 */
export function getCookedStatus(
  cookedDishes: CookedDish[],
  weekPlans: WeekPlan[],
  since: string,
  until?: string,
): Map<string, CookedStatus> {
  const assignedDates = getAssignedDates(weekPlans);
  const result = new Map<string, CookedStatus>();
  for (const cooked of sortByDate(cookedDishes)) {
    if (until && cooked.date > until) continue;
    const dates = assignedDates.get(cooked.id) ?? [];
    const left = Math.max(0, cooked.count - dates.length);
    const current = result.get(cooked.recipeId);
    result.set(cooked.recipeId, {
      left: (current?.left ?? 0) + left,
      cookedOn: current && current.left > 0 ? current.cookedOn : cooked.date,
      planned: (current?.planned ?? 0) + dates.filter((date) => date >= since).length,
    });
  }
  return result;
}

/** 作った料理が手元に残っているか(献立に入れた分も含む) */
export const isInStock = (status: CookedStatus | undefined): boolean =>
  status !== undefined && status.left + status.planned > 0;

/**
 * 食事に加える料理を、作った料理の古いものから割り当てる。残っていなければ割り当てずに加える。
 * 複製や取り消しで前の割り当てが付いていても、ここで付け直す。
 */
export function assignCooked(
  added: PlanEntry[],
  date: string,
  cookedDishes: CookedDish[],
  weekPlans: WeekPlan[],
): PlanEntry[] {
  if (cookedDishes.length === 0) return added;
  const used = new Map([...getAssignedDates(weekPlans)].map(([id, dates]) => [id, dates.length]));
  const cookedIds = new Map<string, string>(); // recipeGroupId → CookedDish.id
  for (const { recipeId, recipeGroupId } of splitMealEntries(added).groups) {
    const cooked = sortByDate(cookedDishes).find(
      (c) => c.recipeId === recipeId && c.date <= date && (used.get(c.id) ?? 0) < c.count,
    );
    if (!cooked) continue;
    used.set(cooked.id, (used.get(cooked.id) ?? 0) + 1);
    cookedIds.set(recipeGroupId, cooked.id);
  }
  return added.map((e) => ({ ...e, cookedId: cookedIds.get(e.recipeGroupId ?? '') }));
}

/** まだ割り当てていない食数を直す。減らすときは古いものから、増やすときは最後に作ったものに足す */
export function withCookedLeft(
  cookedDishes: CookedDish[],
  weekPlans: WeekPlan[],
  recipeId: string,
  left: number,
): CookedDish[] {
  const assignedDates = getAssignedDates(weekPlans);
  const targets = sortByDate(cookedDishes.filter((c) => c.recipeId === recipeId));
  const lefts = targets.map((c) => Math.max(0, c.count - (assignedDates.get(c.id)?.length ?? 0)));
  let diff = left - lefts.reduce((sum, n) => sum + n, 0);
  const counts = new Map(
    targets.map((cooked, i) => {
      const change =
        diff < 0 ? Math.max(diff, -lefts[i]) : i === targets.length - 1 ? diff : 0;
      diff -= change;
      return [cooked.id, cooked.count + change];
    }),
  );
  return cookedDishes.map((c) => ({ ...c, count: counts.get(c.id) ?? c.count }));
}

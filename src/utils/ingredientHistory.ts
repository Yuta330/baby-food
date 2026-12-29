import type { Ingredient, WeekPlan } from '../types';

const BEFORE_ANY_PLAN = '0000-01-01';

/**
 * 食材ごとの「有効な初めて食べた日」をまとめて算出する。
 * 献立全体で登場した最も早い日付(未来日を含む)。Ingredient.triedが付いた食材は、
 * 献立を使い始める前に食べたものとして、どの日付よりも前の日にする。
 */
export function getEffectiveFirstTriedDateMap(
  ingredients: Ingredient[],
  weekPlans: WeekPlan[],
): Map<string, string> {
  const autoEarliest = new Map<string, string>();
  for (const week of weekPlans) {
    for (const day of week.days) {
      for (const meal of day.meals) {
        for (const entry of meal.entries) {
          const current = autoEarliest.get(entry.ingredientId);
          if (!current || day.date < current) {
            autoEarliest.set(entry.ingredientId, day.date);
          }
        }
      }
    }
  }

  const result = new Map<string, string>();
  for (const ingredient of ingredients) {
    const effective = ingredient.tried ? BEFORE_ANY_PLAN : autoEarliest.get(ingredient.id);
    if (effective) result.set(ingredient.id, effective);
  }
  return result;
}

/** 今日以前に食べた実績が一切ない(＝未経験)かどうか */
export function hasNoPastRecord(effectiveDate: string | undefined, today: string): boolean {
  return !effectiveDate || effectiveDate > today;
}

/**
 * 以前のデータにある手入力の「初めて食べた日」を、食べたことがあるかどうかに置き換える。
 * 元の日付は使わないが、消さずに残す。
 */
export function migrateFirstTriedDate(ingredients: Ingredient[], today: string): Ingredient[] {
  return ingredients.map((ingredient: Ingredient & { firstTriedDate?: string }) =>
    ingredient.tried === undefined &&
    ingredient.firstTriedDate &&
    ingredient.firstTriedDate <= today
      ? { ...ingredient, tried: true }
      : ingredient,
  );
}

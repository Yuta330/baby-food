import { useState } from 'react';
import type { Ingredient, MealCountSchedule, PlanEntry, Recipe, WeekPlan } from '../../types';
import { FOOD_CATEGORIES, MAX_MEALS_PER_DAY, MEAL_LABELS } from '../../types';
import { formatMonthDay, getDayLabel, isDateInWeek, isToday } from '../../utils/date';
import {
  getEntryCategory,
  sortByCategory,
  splitMealEntries,
  type RecipeGroup,
} from '../../utils/mealEntries';
import { getDefaultMealCount } from '../../utils/mealSchedule';
import { CategoryDot, CategoryPip } from '../common/CategoryMark';
import { Icon } from '../common/Icon';
import { EntryDialog } from './EntryDialog';
import { RecipeGroupDialog } from './RecipeGroupDialog';
import styles from './PlannerGrid.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  today: string;
  selected: boolean;
  weekPlan: WeekPlan | undefined;
  ingredientMap: Map<string, Ingredient>;
  recipes: Recipe[];
  effectiveDates: Map<string, string>;
  mealCountSchedule: MealCountSchedule | undefined;
}

type OpenDialog =
  | { type: 'entry'; mealIndex: number; entry?: PlanEntry }
  | { type: 'group'; mealIndex: number; group: RecipeGroup; name: string };

const MEAL_INDEXES = Array.from({ length: MAX_MEALS_PER_DAY }, (_, i) => i);

export function DayCard({
  weekStartDate,
  date,
  today,
  selected,
  weekPlan,
  ingredientMap,
  recipes,
  effectiveDates,
  mealCountSchedule,
}: Props) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const day = weekPlan?.days.find((d) => d.date === date);
  const mealCount = Math.max(day ? day.meals.length : 0, getDefaultMealCount(date, mealCountSchedule));
  const dayLabel = getDayLabel(date, weekStartDate);
  const isTodayCard = isToday(date, today);
  const closeDialog = () => setDialog(null);

  const renderEntry = (entry: PlanEntry, mealIndex: number) => (
    <li key={entry.id}>
      <button
        type="button"
        className={styles.row}
        onClick={() => setDialog({ type: 'entry', mealIndex, entry })}
      >
        <CategoryDot category={getEntryCategory(entry, ingredientMap)} />
        <span className={styles.name}>
          {ingredientMap.get(entry.ingredientId)?.name ?? '(削除された食材)'}
        </span>
        {isDateInWeek(effectiveDates.get(entry.ingredientId), weekStartDate) && (
          <span className={styles.first} role="img" aria-label="はじめて">
            初
          </span>
        )}
        <span className={styles.grams}>{entry.grams}g</span>
      </button>
    </li>
  );

  return (
    <section
      className={`${ui.card} ${styles.day} ${isTodayCard ? styles.today : ''}`}
      data-selected={selected || undefined}
      aria-label={`${formatMonthDay(date)}(${dayLabel})`}
    >
      <h2 className={styles.dayHeader}>
        <span className={styles.dayNumber}>{Number(date.slice(8))}</span>
        {dayLabel}
        {isTodayCard && <span className={styles.todayLabel}>今日</span>}
      </h2>

      {MEAL_INDEXES.slice(0, mealCount).map((mealIndex) => {
        const entries = day?.meals[mealIndex]?.entries ?? [];
        const { groups, singles } = splitMealEntries(entries);
        const categories = new Set(entries.map((e) => getEntryCategory(e, ingredientMap)));

        return (
          <div key={mealIndex} className={styles.meal}>
            <div className={styles.mealHeader}>
              <h3 className={styles.mealLabel}>{MEAL_LABELS[mealIndex]}</h3>
              {FOOD_CATEGORIES.map((category) => (
                <CategoryPip
                  key={category}
                  category={category}
                  filled={categories.has(category)}
                  label={`${category}${categories.has(category) ? 'あり' : 'なし'}`}
                />
              ))}
            </div>

            {groups.map((group) => {
              const name = recipes.find((r) => r.id === group.recipeId)?.name ?? '(削除された料理)';
              return (
                <div key={group.recipeGroupId} className={styles.group}>
                  <button
                    type="button"
                    className={styles.groupName}
                    aria-label={`料理「${name}」の量の変更・削除`}
                    onClick={() => setDialog({ type: 'group', mealIndex, group, name })}
                  >
                    <span>{name}</span>
                    <Icon name="pencil" size={12} />
                  </button>
                  <ul>
                    {sortByCategory(group.entries, ingredientMap).map((e) =>
                      renderEntry(e, mealIndex),
                    )}
                  </ul>
                </div>
              );
            })}

            <ul>{sortByCategory(singles, ingredientMap).map((e) => renderEntry(e, mealIndex))}</ul>

            <button
              type="button"
              className={styles.add}
              aria-label={`${formatMonthDay(date)} ${MEAL_LABELS[mealIndex]}に追加`}
              onClick={() => setDialog({ type: 'entry', mealIndex })}
            >
              <Icon name="plus" size={13} />
              追加
            </button>
          </div>
        );
      })}

      {dialog?.type === 'entry' && (
        <EntryDialog
          weekStartDate={weekStartDate}
          date={date}
          mealIndex={dialog.mealIndex}
          mealEntries={day?.meals[dialog.mealIndex]?.entries ?? []}
          ingredientMap={ingredientMap}
          initial={dialog.entry}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'group' && (
        <RecipeGroupDialog
          weekStartDate={weekStartDate}
          date={date}
          mealIndex={dialog.mealIndex}
          group={dialog.group}
          name={dialog.name}
          onClose={closeDialog}
        />
      )}
    </section>
  );
}

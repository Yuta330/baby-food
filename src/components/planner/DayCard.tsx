import { Fragment, useState } from 'react';
import type { Ingredient, MealCountSchedule, PlanEntry, Recipe, WeekPlan } from '../../types';
import { FOOD_CATEGORIES, MAX_MEALS_PER_DAY, MEAL_LABELS } from '../../types';
import { formatMonthDay, getDayLabel, isDateInWeek, isToday } from '../../utils/date';
import {
  getEntryCategory,
  getPresentCategories,
  resolveRecipeName,
  sortByCategory,
  splitMealEntries,
  type RecipeGroup,
} from '../../utils/mealEntries';
import { formatDayMenu } from '../../utils/menuText';
import { getDefaultMealCount } from '../../utils/mealSchedule';
import { getDishKeys, getDishRole, getMissingRoles, sortGroups } from '../../utils/weekMenu';
import { CategoryDot, CategoryPip } from '../common/CategoryMark';
import { Icon } from '../common/Icon';
import { useShareText } from '../common/useShareText';
import { EntryDialog } from './EntryDialog';
import { GroupEntriesDialog } from './GroupEntriesDialog';
import { ROLE_SHORT } from '../common/roleShort';
import { MealDialog } from './MealDialog';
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
  | { type: 'meal'; mealIndex: number }
  // recipeGroupId付きは料理の内訳の編集。閉じると料理のダイアログに戻る
  | { type: 'entry'; mealIndex: number; entryId?: string; recipeGroupId?: string }
  | { type: 'group'; mealIndex: number; recipeGroupId: string }
  | { type: 'makeRecipe'; mealIndex: number };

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
  const shareText = useShareText();
  const day = weekPlan?.days.find((d) => d.date === date);
  const mealCount = Math.max(day ? day.meals.length : 0, getDefaultMealCount(date, mealCountSchedule));
  const dayLabel = getDayLabel(date, weekStartDate);
  const isTodayCard = isToday(date, today);
  const closeDialog = () => setDialog(null);
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const menuText = formatDayMenu(day, dayLabel, recipeMap, ingredientMap);
  const getEntryName = (entry: PlanEntry) =>
    ingredientMap.get(entry.ingredientId)?.name ?? '(削除された食材)';
  const isFirstThisWeek = (entry: PlanEntry) =>
    isDateInWeek(effectiveDates.get(entry.ingredientId), weekStartDate);
  const firstMark = (
    <span className={styles.first} role="img" aria-label="はじめて">
      初
    </span>
  );

  // ダイアログには常に最新の内容を渡す(内訳の編集から料理に戻ったときに古い量を出さない)
  const dialogEntries = (dialog && day?.meals[dialog.mealIndex]?.entries) ?? [];
  const dialogContents = splitMealEntries(dialogEntries);
  const dialogGroupId = dialog && 'recipeGroupId' in dialog ? dialog.recipeGroupId : undefined;
  const dialogGroup = dialogContents.groups.find((g) => g.recipeGroupId === dialogGroupId);

  const renderGroup = (group: RecipeGroup, mealIndex: number) => {
    const name = resolveRecipeName(group, recipeMap);
    return (
      <li key={group.recipeGroupId}>
        <button
          type="button"
          className={styles.dish}
          onClick={() =>
            setDialog({ type: 'group', mealIndex, recipeGroupId: group.recipeGroupId })
          }
        >
          <span className={styles.dishName}>{name}</span>
          <span className={styles.dishItems}>
            {sortByCategory(group.entries, ingredientMap).map((entry) => (
              <Fragment key={entry.id}>
                <span className={styles.dishItem}>
                  <CategoryDot category={getEntryCategory(entry, ingredientMap)} />
                  <span>{getEntryName(entry)}</span>
                  {isFirstThisWeek(entry) && firstMark}
                </span>{' '}
              </Fragment>
            ))}
          </span>
        </button>
      </li>
    );
  };

  const renderEntry = (entry: PlanEntry, mealIndex: number) => (
    <li key={entry.id}>
      <button
        type="button"
        className={styles.row}
        onClick={() => setDialog({ type: 'entry', mealIndex, entryId: entry.id })}
      >
        <CategoryDot category={getEntryCategory(entry, ingredientMap)} />
        <span className={styles.name}>
          {getEntryName(entry)}
        </span>
        {isFirstThisWeek(entry) && firstMark}
      </button>
    </li>
  );

  return (
    <section
      className={`${ui.card} ${styles.day} ${isTodayCard ? styles.today : ''}`}
      data-selected={selected || undefined}
      aria-label={`${formatMonthDay(date)}(${dayLabel})`}
    >
      <div className={styles.dayHeader}>
        <h2 className={styles.dayTitle}>
          <span className={styles.dayNumber}>{Number(date.slice(8))}</span>
          {dayLabel}
        </h2>
        {isTodayCard && <span className={styles.todayLabel}>今日</span>}
        {menuText && (
          <button
            type="button"
            className={styles.share}
            aria-label={`${formatMonthDay(date)}の献立を送る`}
            onClick={() => shareText(menuText)}
          >
            <Icon name="share" />
          </button>
        )}
      </div>

      {MEAL_INDEXES.slice(0, mealCount).map((mealIndex) => {
        const entries = day?.meals[mealIndex]?.entries ?? [];
        const { groups, singles } = splitMealEntries(entries);
        const categories = getPresentCategories(entries, ingredientMap);
        const missing =
          entries.length > 0 && date >= today
            ? getMissingRoles(getDishKeys(entries, recipeMap), (key) =>
                getDishRole(key, recipeMap, ingredientMap, entries),
              )
            : [];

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

            <ul>{sortGroups(groups, recipeMap).map((group) => renderGroup(group, mealIndex))}</ul>
            <ul>{sortByCategory(singles, ingredientMap).map((e) => renderEntry(e, mealIndex))}</ul>

            {missing.length > 0 && (
              <p className={styles.missing}>
                {missing.map((role) => `${ROLE_SHORT[role]}なし`).join('・')}
              </p>
            )}

            <button
              type="button"
              className={styles.add}
              aria-label={`${formatMonthDay(date)} ${MEAL_LABELS[mealIndex]}に${entries.length > 0 ? '追加・変更' : '献立を入れる'}`}
              onClick={() => setDialog({ type: 'meal', mealIndex })}
            >
              <Icon name="plus" size={13} />
              {entries.length > 0 ? '追加・変更' : '献立を入れる'}
            </button>
            {singles.length >= 2 && (
              <button
                type="button"
                className={styles.add}
                onClick={() => setDialog({ type: 'makeRecipe', mealIndex })}
              >
                <Icon name="bowl" size={13} />
                単品を料理にまとめる
              </button>
            )}
          </div>
        );
      })}

      {dialog?.type === 'meal' && (
        <MealDialog
          weekStartDate={weekStartDate}
          date={date}
          today={today}
          mealIndex={dialog.mealIndex}
          entries={dialogEntries}
          ingredientMap={ingredientMap}
          effectiveDates={effectiveDates}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'entry' && (
        <EntryDialog
          weekStartDate={weekStartDate}
          date={date}
          mealIndex={dialog.mealIndex}
          mealEntries={dialogEntries}
          ingredientMap={ingredientMap}
          initial={dialogEntries.find((e) => e.id === dialog.entryId)}
          group={dialogGroup}
          onClose={() =>
            dialog.recipeGroupId
              ? setDialog({
                  type: 'group',
                  mealIndex: dialog.mealIndex,
                  recipeGroupId: dialog.recipeGroupId,
                })
              : closeDialog()
          }
        />
      )}
      {dialog?.type === 'group' && dialogGroup && (
        <RecipeGroupDialog
          weekStartDate={weekStartDate}
          date={date}
          mealIndex={dialog.mealIndex}
          group={dialogGroup}
          name={resolveRecipeName(dialogGroup, recipeMap)}
          ingredientMap={ingredientMap}
          onOpenEntry={(entryId) => setDialog({ ...dialog, type: 'entry', entryId })}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'makeRecipe' && (
        <GroupEntriesDialog
          weekStartDate={weekStartDate}
          date={date}
          mealIndex={dialog.mealIndex}
          entries={sortByCategory(dialogContents.singles, ingredientMap)}
          ingredientMap={ingredientMap}
          onClose={closeDialog}
        />
      )}
    </section>
  );
}

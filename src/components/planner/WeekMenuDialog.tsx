import { Fragment, useState } from 'react';
import type { Ingredient, MealRole, Recipe } from '../../types';
import { MAX_MEALS_PER_DAY, MEAL_LABELS, MEAL_ROLES, OTHER_ROLE } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import {
  addDays,
  formatMonthDay,
  formatWeekRange,
  getAgeInMonths,
  getDayLabel,
  getWeekDates,
} from '../../utils/date';
import { getMealEntries, resolveRecipeName, splitMealEntries } from '../../utils/mealEntries';
import { getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import {
  arrangeWeekMenu,
  getDishKeys,
  getDishRole,
  getFruitYogurtSuggestions,
  getMenuChanges,
  getMissingRoles,
  getRecipeRole,
  getSkipKey,
  getWeekSlots,
  recipeKey,
  type DishKey,
  type MealSlot,
  type WeekMenu,
} from '../../utils/weekMenu';
import { ChoiceChip, ChoiceChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { useToast } from '../common/Toast';
import { ROLE_SHORT } from './roleShort';
import { RoleSelect } from '../recipes/RoleSelect';
import { getRecipeNotes } from './recipeNotes';
import styles from './WeekMenuDialog.module.css';
import ui from '../common/ui.module.css';

const RECENT_DAYS = 28;
const FRUIT_ROLE: MealRole = '果物・ヨーグルト'; // 果物とヨーグルトは必ずセットで1品と数える

interface Props {
  weekStartDate: string;
  today: string;
  ingredientMap: Map<string, Ingredient>;
  effectiveDates: Map<string, string>;
  onClose: () => void;
}

/** 今週作る料理を選び、1週間の食事へ並べる。並べた結果は表で手直ししてから保存する */
export function WeekMenuDialog({
  weekStartDate,
  today,
  ingredientMap,
  effectiveDates,
  onClose,
}: Props) {
  const { data, getWeekPlan, addRecipe, setSkippedMeals, updateRecipe, updateWeekMenu } = useAppData();
  const toast = useToast();
  const [picked, setPicked] = useState<ReadonlySet<DishKey>>(new Set());
  const [reset, setReset] = useState(false);
  const [menu, setMenu] = useState<WeekMenu | null>(null); // nullの間は料理を選ぶ画面
  const [brush, setBrush] = useState<DishKey>('');

  const weekPlan = getWeekPlan(weekStartDate);
  const recipeMap = new Map(data.recipes.map((r) => [r.id, r]));
  const slots = getWeekSlots(weekStartDate, weekPlan, data.settings.mealCountSchedule);
  const getEntries = ({ date, mealIndex }: MealSlot) =>
    getMealEntries(data.weekPlans, date, mealIndex);
  const skippedMeals = new Set(data.settings.skippedMeals);
  const skipKeyOf = ({ date, mealIndex }: MealSlot) => getSkipKey(date, weekStartDate, mealIndex);
  const isSkipped = (slot: MealSlot) => skippedMeals.has(skipKeyOf(slot));
  // 終わった日の献立は記録なので、自動では変えない
  const isOpen = (slot: MealSlot) => slot.date >= today && !isSkipped(slot);
  const mealCount = Math.max(...slots.map((s) => s.mealIndex)) + 1;
  const hasOpenSlot = slots.some(isOpen);
  const hasEntries = slots.some((s) => isOpen(s) && getEntries(s).length > 0);

  // 月齢が最も低い週の初めで判定し、週の途中で解禁される食材も安全側に扱う
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, weekStartDate);
  const notesOf = (recipe: Recipe) =>
    getRecipeNotes(recipe, ingredientMap, effectiveDates, ageMonths, weekStartDate);
  const usage = getRecipeUsageMap(
    data.weekPlans,
    addDays(weekStartDate, -1),
    addDays(weekStartDate, -RECENT_DAYS),
  );
  const recipes = searchRecipes(data.recipes, '', ingredientMap, usage);
  const unsorted = recipes.filter((r) => !getRecipeRole(r));

  const findRecipe = (key: DishKey) =>
    key.startsWith('recipe:') ? recipeMap.get(key.slice('recipe:'.length)) : undefined;
  const getRole = (key: DishKey) => getDishRole(key, recipeMap, ingredientMap);

  const deletedNames = new Map<DishKey, string>(
    slots.flatMap((s) =>
      splitMealEntries(getEntries(s)).groups.map(
        (g) => [`group:${g.recipeGroupId}`, resolveRecipeName(g, recipeMap)] as const,
      ),
    ),
  );
  const getName = (key: DishKey) =>
    findRecipe(key)?.name ??
    deletedNames.get(key) ??
    ingredientMap.get(key.slice('food:'.length))?.name ??
    '(削除された食材)';

  const togglePick = (key: DishKey) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const openTable = (auto: boolean) => {
    const current: WeekMenu = new Map(
      slots.map((s) => [
        s.id,
        reset && isOpen(s) ? [] : getDishKeys(getEntries(s), recipeMap),
      ]),
    );
    const picks = new Map(
      MEAL_ROLES.map((role) => [role, [...picked].filter((key) => getRole(key) === role)]),
    );
    // 用意しない食事は飛ばし、その前後の食事を続きとみなして並びを決める
    const arranged = arrangeWeekMenu(
      slots.filter((s) => !isSkipped(s) || current.get(s.id)!.length > 0),
      current,
      picks,
      getRole,
      isOpen,
    );
    const next = auto ? new Map([...current, ...arranged]) : current;
    setMenu(next);
    setBrush([...picked, ...[...next.values()].flat()][0] ?? '');
  };

  if (menu) {
    const brushes = [...new Set([...picked, ...[...menu.values()].flat()])];
    const countOf = (key: DishKey) =>
      [...menu.values()].filter((keys) => keys.includes(key)).length;
    const brushRole = getRole(brush);

    const toggleCell = (slot: MealSlot) => {
      const keys = menu.get(slot.id) ?? [];
      const next = keys.includes(brush)
        ? keys.filter((key) => key !== brush)
        : [
            // 1食に各区分1品として入れ替える
            ...keys.filter(
              (key) =>
                !brushRole ||
                brushRole === OTHER_ROLE ||
                getRole(key) !== brushRole,
            ),
            brush,
          ];
      setMenu(new Map(menu).set(slot.id, next));
    };

    const missingOf = (slot: MealSlot) => {
      const keys = menu.get(slot.id) ?? [];
      return isSkipped(slot) && keys.length === 0 ? [] : getMissingRoles(keys, getRole);
    };
    const lackingCount = slots.filter((s) => s.date >= today && missingOf(s).length > 0).length;

    return (
      <Dialog
        key="table" // 選ぶ画面のスクロール位置を引き継がない
        title="並びを確認"
        description="料理を選んでから食事をタップすると、入れ外しできます。同じ区分の料理は入れ替わります。"
        keepOnBackdrop
        onClose={onClose}
      >
        <div className={styles.brushes} role="group" aria-label="入れる料理">
          <ChoiceChips>
            {brushes.map((key) => (
              <ChoiceChip
                key={key}
                label={`${getName(key)} ${countOf(key)}食`}
                selected={key === brush}
                onToggle={() => setBrush(key)}
              />
            ))}
          </ChoiceChips>
        </div>
        <div className={styles.table}>
          {getWeekDates(weekStartDate).map((date) => (
            <div key={date} className={styles.day}>
              <div className={styles.dayLabel}>
                <strong>{Number(date.slice(8))}</strong>
                {getDayLabel(date, weekStartDate)}
              </div>
              {slots
                .filter((s) => s.date === date)
                .map((slot) => {
                  const keys = [...(menu.get(slot.id) ?? [])].sort(
                    (a, b) => roleOrder(getRole(a)) - roleOrder(getRole(b)),
                  );
                  const missing = date >= today ? missingOf(slot) : [];
                  const status =
                    keys.length === 0 && isSkipped(slot)
                      ? '用意しない'
                      : missing.length === MEAL_ROLES.length
                        ? '未定'
                        : missing.map((role) => `${ROLE_SHORT[role]}なし`).join('・');
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={styles.cell}
                      aria-label={`${formatMonthDay(date)} ${MEAL_LABELS[slot.mealIndex]}: ${
                        keys.map(getName).join('、') || 'なし'
                      }${status && `(${status})`}`}
                      aria-pressed={keys.includes(brush)}
                      disabled={!brush}
                      onClick={() => toggleCell(slot)}
                    >
                      {keys.map((key) => (
                        <span
                          key={key}
                          className={key === brush ? styles.active : undefined}
                        >
                          {getName(key)}
                        </span>
                      ))}
                      {status && (
                        <span className={missing.length > 0 ? styles.missing : styles.none}>
                          {status}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
        <p className={lackingCount > 0 ? styles.missing : styles.none} role="status">
          {lackingCount > 0
            ? `足りない食事が${lackingCount}食あります(保存はできます)`
            : '今日以降の食事は、すべてそろっています'}
        </p>
        <DialogFooter>
          <button
            type="button"
            className={`${ui.button} ${styles.back}`}
            onClick={() => setMenu(null)}
          >
            選び直す
          </button>
          <button
            type="button"
            className={ui.primary}
            onClick={() => {
              updateWeekMenu(
                weekStartDate,
                getMenuChanges(slots, menu, getEntries, recipeMap, ingredientMap),
              );
              toast('1週間の献立を保存しました');
              onClose();
            }}
          >
            保存
          </button>
        </DialogFooter>
      </Dialog>
    );
  }

  const renderChips = (list: Recipe[]) => (
    <ChoiceChips>
      {list.map((recipe) => {
        const { notes, disabled } = notesOf(recipe);
        const key = recipeKey(recipe.id);
        return (
          <ChoiceChip
            key={key}
            label={recipe.name}
            selected={picked.has(key)}
            notes={notes}
            disabled={disabled}
            onToggle={() => {
              if (!recipeMap.has(recipe.id)) addRecipe(recipe);
              togglePick(key);
            }}
          />
        );
      })}
    </ChoiceChips>
  );
  const canArrange = hasOpenSlot && [...picked].some((key) => getRole(key) !== OTHER_ROLE);

  return (
    <Dialog
      key="pick"
      title="1週間の献立を組む"
      description={formatWeekRange(weekStartDate)}
      keepOnBackdrop
      onClose={onClose}
    >
      <p className={styles.hint}>
        {hasOpenSlot
          ? '作る料理を選ぶと、区分ごとに1食1品ずつ、偏らないように並べます。昨日までの日には入れません。'
          : '終わった週なので、自動では並べられません。'}
      </p>
      <div className={styles.scroll}>
        {mealCount < MAX_MEALS_PER_DAY && (
          <p className={styles.mealCount}>
            この週は1日{mealCount}食です。食事の回数は、設定画面の開始日で変えられます。
          </p>
        )}
        <details className={styles.skip}>
          <summary>
            用意しない食事(保育園の昼など): {slots.filter(isSkipped).length || 'なし'}
            {slots.some(isSkipped) && '食'}
          </summary>
          <p className={styles.none}>
            タップした食事には自動で入れず、足りない表示も出しません。ほかの週の同じ曜日にも使われます。
          </p>
          <div className={styles.skipGrid}>
            {MEAL_LABELS.slice(0, mealCount).map((label, mealIndex) => (
              <Fragment key={label}>
                <span>{label}</span>
                {getWeekDates(weekStartDate).map((date) => {
                  const slot = slots.find((s) => s.date === date && s.mealIndex === mealIndex);
                  if (!slot) return <span key={date} />;
                  const dayLabel = getDayLabel(date, weekStartDate);
                  return (
                    <button
                      key={date}
                      type="button"
                      aria-label={`${formatMonthDay(date)}(${dayLabel})の${label}は用意しない`}
                      aria-pressed={isSkipped(slot)}
                      onClick={() => {
                        const next = new Set(skippedMeals);
                        if (!next.delete(skipKeyOf(slot))) next.add(skipKeyOf(slot));
                        setSkippedMeals([...next]);
                      }}
                    >
                      <strong>{Number(date.slice(8))}</strong>
                      {dayLabel}
                    </button>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </details>
        {unsorted.length > 0 && (
          <section className={styles.section}>
            <h3 className={styles.heading}>区分が決まっていない料理</h3>
            <p className={styles.none}>区分を選ぶと、下の一覧に移ります。</p>
            {unsorted.map((recipe) => (
              <div key={recipe.id} className={styles.unsorted}>
                {recipe.name}
                <RoleSelect
                  label={`${recipe.name}の区分`}
                  value={undefined}
                  onChange={(role) => updateRecipe({ ...recipe, role })}
                />
              </div>
            ))}
          </section>
        )}
        {[...MEAL_ROLES, OTHER_ROLE].map((role) => {
          const list = recipes.filter((r) => getRecipeRole(r) === role);
          if (role === FRUIT_ROLE) {
            list.push(...getFruitYogurtSuggestions(data.ingredients, data.recipes));
          }
          const isLacking = role !== OTHER_ROLE && !list.some((r) => picked.has(recipeKey(r.id)));
          if (role === OTHER_ROLE && list.length === 0) return null;
          return (
            <section key={role} className={styles.section} aria-label={role}>
              <h3 className={styles.heading}>
                {role}
                {role === OTHER_ROLE && '(次の画面で入れる食事を選びます)'}
                {isLacking && picked.size > 0 && (
                  <span className={styles.missing}> まだ選んでいません</span>
                )}
              </h3>
              {list.length > 0 ? (
                renderChips(list)
              ) : (
                <p className={styles.none}>登録された料理がありません</p>
              )}
            </section>
          );
        })}
        {hasEntries && (
          <label className={styles.reset}>
            <input type="checkbox" checked={reset} onChange={(e) => setReset(e.target.checked)} />
            今日以降に入っている献立を消して、最初から組み直す
          </label>
        )}
      </div>
      <DialogFooter>
        <button
          type="button"
          className={ui.button}
          disabled={picked.size === 0 && !hasEntries}
          onClick={() => openTable(false)}
        >
          自分で並べる
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={!canArrange}
          onClick={() => openTable(true)}
        >
          自動で並べる
        </button>
      </DialogFooter>
    </Dialog>
  );
}

function roleOrder(role: ReturnType<typeof getRecipeRole>): number {
  const index = MEAL_ROLES.findIndex((r) => r === role);
  return index === -1 ? MEAL_ROLES.length : index;
}

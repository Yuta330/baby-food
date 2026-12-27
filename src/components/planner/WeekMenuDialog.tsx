import { useState } from 'react';
import type { Ingredient, MealRole, Recipe } from '../../types';
import { MEAL_LABELS, MEAL_ROLES, OTHER_ROLE } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import {
  addDays,
  formatMonthDay,
  formatWeekRange,
  getAgeInMonths,
  getDayLabel,
  getWeekDates,
} from '../../utils/date';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getMealEntries, resolveRecipeName, splitMealEntries } from '../../utils/mealEntries';
import { getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import {
  arrangeWeekMenu,
  foodKey,
  getDishKeys,
  getMenuChanges,
  getRecipeRole,
  getWeekSlots,
  recipeKey,
  type DishKey,
  type MealSlot,
  type WeekMenu,
} from '../../utils/weekMenu';
import { ChoiceChip, ChoiceChips, IngredientChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { useToast } from '../common/Toast';
import { RoleSelect } from '../recipes/RoleSelect';
import { getRecipeNotes } from './recipeNotes';
import styles from './WeekMenuDialog.module.css';
import ui from '../common/ui.module.css';

const RECENT_DAYS = 28;
const FRUIT_ROLE: MealRole = '果物・ヨーグルト';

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
  const { data, getWeekPlan, updateRecipe, updateWeekMenu } = useAppData();
  const toast = useToast();
  const [picked, setPicked] = useState<ReadonlySet<DishKey>>(new Set());
  const [showFoods, setShowFoods] = useState(false);
  const [reset, setReset] = useState(false);
  const [menu, setMenu] = useState<WeekMenu | null>(null); // nullの間は料理を選ぶ画面
  const [brush, setBrush] = useState<DishKey>('');

  const weekPlan = getWeekPlan(weekStartDate);
  const recipeMap = new Map(data.recipes.map((r) => [r.id, r]));
  const slots = getWeekSlots(weekStartDate, weekPlan, data.settings.mealCountSchedule);
  const getEntries = ({ date, mealIndex }: MealSlot) =>
    getMealEntries(data.weekPlans, date, mealIndex);
  // 終わった日の献立は記録なので、自動では変えない
  const isOpen = ({ date }: MealSlot) => date >= today;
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
  const getRole = (key: DishKey) => {
    const recipe = findRecipe(key);
    if (recipe) return getRecipeRole(recipe);
    // 単品の食材は、果物・ヨーグルトとして選んだものだけを区分に数える
    return key.startsWith('food:') && picked.has(key) ? FRUIT_ROLE : undefined;
  };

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
    const next = auto ? arrangeWeekMenu(slots, current, picks, getRole, isOpen) : current;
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
            // ご飯・メイン・スープは1食1品として入れ替える。果物とヨーグルトは両方出せる
            ...keys.filter(
              (key) =>
                !brushRole ||
                brushRole === OTHER_ROLE ||
                brushRole === FRUIT_ROLE ||
                getRole(key) !== brushRole,
            ),
            brush,
          ];
      setMenu(new Map(menu).set(slot.id, next));
    };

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
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={styles.cell}
                      aria-label={`${formatMonthDay(date)} ${MEAL_LABELS[slot.mealIndex]}: ${
                        keys.map(getName).join('、') || 'なし'
                      }`}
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
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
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
            onToggle={() => togglePick(key)}
          />
        );
      })}
    </ChoiceChips>
  );
  const pickedFoods = data.ingredients.filter((i) => picked.has(foodKey(i.id)));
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
          if (role === OTHER_ROLE && list.length === 0) return null;
          return (
            <section key={role} className={styles.section} aria-label={role}>
              <h3 className={styles.heading}>
                {role}
                {role === OTHER_ROLE && '(次の画面で入れる食事を選びます)'}
              </h3>
              {list.length > 0
                ? renderChips(list)
                : role !== FRUIT_ROLE && <p className={styles.none}>登録された料理がありません</p>}
              {role === FRUIT_ROLE && (
                <>
                  {!showFoods && pickedFoods.length > 0 && (
                    <p className={styles.none}>
                      食材から: {pickedFoods.map((i) => i.name).join('、')}
                    </p>
                  )}
                  <button
                    type="button"
                    className={styles.more}
                    aria-expanded={showFoods}
                    onClick={() => setShowFoods(!showFoods)}
                  >
                    {showFoods ? '食材の一覧を閉じる' : '食材から選ぶ'}
                  </button>
                  {showFoods && (
                    <IngredientChips
                      ingredients={data.ingredients}
                      selectedIds={new Set(pickedFoods.map((i) => i.id))}
                      isDisabled={(i) => getRecommendationStatus(i, ageMonths) === 'forbidden'}
                      onToggle={(i) => togglePick(foodKey(i.id))}
                    />
                  )}
                </>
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

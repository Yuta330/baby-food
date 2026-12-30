import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import type { Ingredient, MealRole, Recipe, RecipeRole } from '../../types';
import { MAX_MEALS_PER_DAY, MEAL_LABELS, MEAL_ROLES, OTHER_ROLE } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { getCookedStatus, isInStock } from '../../utils/cooked';
import {
  addDays,
  formatMonthDay,
  formatWeekRange,
  getAgeInMonths,
  getDayLabel,
  getWeekDates,
} from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getMealEntries, resolveRecipeName, splitMealEntries } from '../../utils/mealEntries';
import { getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import {
  arrangeWeekMenu,
  cycleDish,
  getDishKeys,
  getDishOrder,
  getDishRole,
  getFruitYogurtSuggestions,
  getMenuChanges,
  getMissingRoles,
  getRecipeRole,
  getWeekSlots,
  recipeKey,
  type DishKey,
  type MealSlot,
  type WeekMenu,
} from '../../utils/weekMenu';
import { ChoiceChip, ChoiceChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import { ROLE_SHORT } from '../common/roleShort';
import { RecipeForm } from '../recipes/RecipeForm';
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
  const { data, getWeekPlan, addRecipe, updateRecipe, updateWeekMenu } = useAppData();
  const toast = useToast();
  // 用意しない食事(MealSlot.id)。週ごとに変わるので保存しない
  const [skippedIds, setSkippedIds] = useState<ReadonlySet<string>>(new Set());
  const [reset, setReset] = useState(false);
  const [menu, setMenu] = useState<WeekMenu | null>(null); // nullの間は料理を選ぶ画面
  const [tab, setTab] = useState<RecipeRole>(MEAL_ROLES[0]);
  // 並べる画面で切り替えられる料理。途中で0食になっても候補に残るよう、開いたときに決める
  const [candidates, setCandidates] = useState<DishKey[]>([]);

  const [creatingRole, setCreatingRole] = useState<RecipeRole | null>(null); // 料理の登録中
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(0);
  // 料理の登録から戻ったときに、元の位置から続けられるようにする
  useLayoutEffect(() => {
    if (!creatingRole && scrollRef.current) scrollRef.current.scrollTop = scrollTop.current;
  }, [creatingRole]);

  const weekPlan = getWeekPlan(weekStartDate);
  const recipeMap = new Map(data.recipes.map((r) => [r.id, r]));
  const slots = getWeekSlots(weekStartDate, weekPlan, data.settings.mealCountSchedule);
  const getEntries = ({ date, mealIndex }: MealSlot) =>
    getMealEntries(data.weekPlans, date, mealIndex);
  const isSkipped = (slot: MealSlot) => skippedIds.has(slot.id);
  // 終わった日の献立は記録なので、この画面では変えない(直すときは1食ずつの入力から)
  const isPast = (slot: MealSlot) => slot.date < today;
  const isOpen = (slot: MealSlot) => !isPast(slot) && !isSkipped(slot);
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
  const cookedStatus = getCookedStatus(
    data.cookedDishes,
    data.weekPlans,
    weekStartDate < today ? weekStartDate : today,
  );
  const leftOf = (recipe: Recipe) => cookedStatus.get(recipe.id)?.left ?? 0;
  // 作った料理を先に並べる
  const recipes = searchRecipes(data.recipes, '', ingredientMap, usage).sort(
    (a, b) => Number(isInStock(cookedStatus.get(b.id))) - Number(isInStock(cookedStatus.get(a.id))),
  );
  const unsorted = recipes.filter((r) => !getRecipeRole(r));

  const findRecipe = (key: DishKey) =>
    key.startsWith('recipe:') ? recipeMap.get(key.slice('recipe:'.length)) : undefined;
  const weekEntries = slots.flatMap(getEntries);
  const getRole = (key: DishKey) => getDishRole(key, recipeMap, ingredientMap, weekEntries);

  // マスタにない料理(この回だけのメニュー・削除した料理)の名前
  const unlistedNames = new Map<DishKey, string>(
    slots.flatMap((s) =>
      splitMealEntries(getEntries(s)).groups.map(
        (g) => [`group:${g.recipeGroupId}`, resolveRecipeName(g, recipeMap)] as const,
      ),
    ),
  );
  const getName = (key: DishKey) =>
    findRecipe(key)?.name ??
    unlistedNames.get(key) ??
    ingredientMap.get(key.slice('food:'.length))?.name ??
    '(削除された食材)';

  // 前から入っている料理でも、禁止食材を含むものや削除済みのものは、ほかの食事へ広げない
  const canPlace = (key: DishKey) => {
    const recipe = findRecipe(key);
    if (recipe) return !notesOf(recipe).disabled;
    const food = key.startsWith('food:')
      ? ingredientMap.get(key.slice('food:'.length))
      : undefined;
    return food !== undefined && getRecommendationStatus(food, ageMonths) !== 'forbidden';
  };

  // 作った数の決まっている料理と、その週に割り当てられる食数
  const cookedLimits = new Map<DishKey, number>(
    data.recipes.flatMap((recipe) => {
      const status = cookedStatus.get(recipe.id);
      if (!status || !isInStock(status)) return [];
      const assigned = slots.filter((s) =>
        getEntries(s).some((e) => e.recipeId === recipe.id && e.cookedId),
      );
      return [[recipeKey(recipe.id), status.left + assigned.length]];
    }),
  );
  const dishOrder = (key: DishKey) => getDishOrder(cookedLimits.has(key), getRole(key));
  /** 下書きどおりに割り当てたとき、あと何食残るか。負なら作った数を超えている */
  const getCookedLeft = (key: DishKey, draft: WeekMenu) => {
    const limit = cookedLimits.get(key);
    if (limit === undefined) return undefined;
    const used = slots.filter((slot) => {
      if (!draft.get(slot.id)?.includes(key)) return false;
      const entries = getEntries(slot).filter((e) => recipeKey(e.recipeId ?? '') === key);
      // 作った料理からではない食事は、そのまま残す限り数に入れない
      return entries.length === 0 || entries.some((e) => e.cookedId);
    });
    return limit - used.length;
  };

  // 今日以降に入っている料理と、まだ割り当てていない作った料理は、選んだ状態から始める
  const [picked, setPicked] = useState<ReadonlySet<DishKey>>(
    () =>
      new Set(
        slots
          .filter(isOpen)
          .flatMap((s) => getDishKeys(getEntries(s), recipeMap))
          .concat(
            hasOpenSlot
              ? recipes.filter((r) => leftOf(r) > 0).map((r) => recipeKey(r.id))
              : [],
          )
          .filter((key) => findRecipe(key) && canPlace(key)),
      ),
  );

  // 作った料理のほかに、最初から一覧に出す料理。選び外しで動かないよう、開いたときに決める
  const [shownKeys, setShownKeys] = useState<ReadonlySet<DishKey>>(picked);
  const [expandedRoles, setExpandedRoles] = useState<ReadonlySet<RecipeRole>>(new Set());
  /** 作った料理があるときは、作っていない料理を隠しておく。果物とヨーグルトは作り置きしないので隠さない */
  const isFolded = (recipe: Recipe, role: RecipeRole) => {
    const key = recipeKey(recipe.id);
    return (
      cookedLimits.size > 0 &&
      role !== FRUIT_ROLE &&
      !expandedRoles.has(role) &&
      !cookedLimits.has(key) &&
      !shownKeys.has(key)
    );
  };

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
      new Map([...cookedLimits.keys()].map((key) => [key, getCookedLeft(key, current)!])),
    );
    const next = auto ? new Map([...current, ...arranged]) : current;
    setMenu(next);
    setCandidates(
      [...new Set([...picked, ...[...next.values()].flat()])]
        .filter(canPlace)
        .sort((a, b) => dishOrder(a) - dishOrder(b)),
    );
    setTab(MEAL_ROLES[0]);
  };

  if (menu) {
    const countOf = (key: DishKey) =>
      [...menu.values()].filter((keys) => keys.includes(key)).length;
    const overs = [...cookedLimits.keys()].flatMap((key) => {
      const left = getCookedLeft(key, menu)!;
      return left < 0 ? [`${getName(key)} ${-left}食分`] : [];
    });
    // 区分のわからない料理や単品の食材は「その他」で扱う
    const isInTab = (key: DishKey) => (getRole(key) ?? OTHER_ROLE) === tab;
    const hasOther = [...candidates, ...[...menu.values()].flat()].some(
      (key) => (getRole(key) ?? OTHER_ROLE) === OTHER_ROLE,
    );
    const tabCandidates = candidates.filter(isInTab);

    // この回だけのメニューは、入っていた食事でだけ選び直せるようにする
    const candidatesOf = (slot: MealSlot) => [
      ...getDishKeys(getEntries(slot), recipeMap).filter(
        (key) => key.startsWith('group:') && isInTab(key),
      ),
      ...tabCandidates,
    ];
    const changeCell = (slot: MealSlot) => {
      const keys = menu.get(slot.id) ?? [];
      const next = cycleDish(keys, candidatesOf(slot), isInTab, tab !== OTHER_ROLE);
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
        description={`種類を選んで食事をタップすると、料理が順に切り替わります。${
          slots.some(isPast) ? '昨日までの献立は変えられません。' : ''
        }`}
        keepOnBackdrop
        onClose={onClose}
      >
        <Segmented<RecipeRole>
          label="変更する種類"
          options={hasOther ? [...MEAL_ROLES, OTHER_ROLE] : MEAL_ROLES}
          value={tab}
          onChange={setTab}
          getLabel={(role) => ROLE_SHORT[role]}
        />
        <p className={styles.order}>
          {tabCandidates.length > 0
            ? [
                ...tabCandidates.map((key) => {
                  const left = getCookedLeft(key, menu);
                  const rest = left === undefined ? '' : `・あと${Math.max(0, left)}`;
                  return `${getName(key)}(${countOf(key)}食${rest})`;
                }),
                'なし',
              ].join(' → ')
            : 'この種類の料理を選んでいません。「選び直す」から選べます。'}
        </p>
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
                    (a, b) => dishOrder(a) - dishOrder(b),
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
                      disabled={
                        isPast(slot) || (candidatesOf(slot).length === 0 && !keys.some(isInTab))
                      }
                      onClick={() => changeCell(slot)}
                    >
                      {keys.map((key) => (
                        <span
                          key={key}
                          className={isInTab(key) ? styles.active : undefined}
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
        {overs.length > 0 && (
          <p className={styles.none} role="status">
            作った数より多く入れています: {overs.join('、')}
          </p>
        )}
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
                getMenuChanges(slots.filter((s) => !isPast(s)), menu, getEntries, recipeMap, ingredientMap),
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

  if (creatingRole) {
    return (
      <RecipeForm
        ingredients={data.ingredients}
        defaultRole={creatingRole}
        onSave={(name, items, role) => {
          const recipe = { id: createId(), name, items, role };
          addRecipe(recipe);
          setShownKeys(new Set(shownKeys).add(recipeKey(recipe.id)));
          // 禁止食材を含む料理は登録だけにする
          if (!notesOf(recipe).disabled) togglePick(recipeKey(recipe.id));
          toast(`${name}を登録しました`);
          setCreatingRole(null);
        }}
        onCancel={() => setCreatingRole(null)}
      />
    );
  }

  const openRecipeForm = (role: RecipeRole) => {
    scrollTop.current = scrollRef.current?.scrollTop ?? 0;
    setCreatingRole(role);
  };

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
            notes={
              cookedLimits.has(key)
                ? [{ text: `あと${leftOf(recipe)}食`, tone: 'info' }, ...notes]
                : notes
            }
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
          ? '料理を選ぶと、区分ごとに1食1品ずつ、偏らないように並べます。作った料理は、作った数までにします。昨日までの献立は変わりません。'
          : '用意する食事がないので、自動では並べられません。'}
      </p>
      <div ref={scrollRef} className={styles.scroll}>
        {mealCount < MAX_MEALS_PER_DAY && (
          <p className={styles.mealCount}>
            この週は1日{mealCount}食です。食事の回数は、設定画面の開始日で変えられます。
          </p>
        )}
        <section className={styles.section}>
          <h3 className={styles.heading}>用意しない食事(保育園の昼など)</h3>
          <p className={styles.none}>タップして選んだ食事には、自動で料理を入れません。</p>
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
                      disabled={isPast(slot)}
                      onClick={() => {
                        const next = new Set(skippedIds);
                        if (!next.delete(slot.id)) next.add(slot.id);
                        setSkippedIds(next);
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
        </section>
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
          const visible = list.filter((r) => !isFolded(r, role));
          const foldedCount = list.length - visible.length;
          const isLacking = role !== OTHER_ROLE && !list.some((r) => picked.has(recipeKey(r.id)));
          return (
            <section key={role} className={styles.section} aria-label={role}>
              <h3 className={styles.heading}>
                {role}
                {role === OTHER_ROLE && '(次の画面で入れる食事を選びます)'}
                {isLacking && picked.size > 0 && (
                  <span className={styles.missing}> まだ選んでいません</span>
                )}
              </h3>
              {visible.length > 0 ? (
                renderChips(visible)
              ) : (
                <p className={styles.none}>
                  {foldedCount > 0 ? '作った料理がありません' : '登録された料理がありません'}
                </p>
              )}
              <div className={styles.actions}>
                {foldedCount > 0 && (
                  <button
                    type="button"
                    className={styles.create}
                    aria-label={`ほかの${role === OTHER_ROLE ? '料理' : role}${foldedCount}品から選ぶ`}
                    onClick={() => setExpandedRoles(new Set(expandedRoles).add(role))}
                  >
                    ほかの{foldedCount}品から選ぶ
                  </button>
                )}
                <button
                  type="button"
                  className={styles.create}
                  onClick={() => openRecipeForm(role)}
                >
                  <Icon name="plus" size={14} />
                  新しい{role === OTHER_ROLE ? '料理' : role}を登録
                </button>
              </div>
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
          className={hasEntries && !reset ? ui.primary : ui.button}
          disabled={picked.size === 0 && !hasEntries}
          onClick={() => openTable(false)}
        >
          {hasEntries && !reset ? '今の献立を直す' : '自分で並べる'}
        </button>
        <button
          type="button"
          className={hasEntries && !reset ? ui.button : ui.primary}
          disabled={!canArrange}
          onClick={() => openTable(true)}
        >
          {hasEntries && !reset ? '足りない分を自動で' : '自動で並べる'}
        </button>
      </DialogFooter>
    </Dialog>
  );
}

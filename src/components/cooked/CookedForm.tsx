import { useLayoutEffect, useRef, useState } from 'react';
import type { Recipe, RecipeRole } from '../../types';
import { MEAL_ROLES, OTHER_ROLE } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import type { CookedStatus } from '../../utils/cooked';
import { addDays, getAgeInMonths } from '../../utils/date';
import { createId } from '../../utils/id';
import { getDefaultMealCount } from '../../utils/mealSchedule';
import { getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { ChoiceChip, ChoiceChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { useToast } from '../common/Toast';
import { getRecipeNotes } from '../planner/recipeNotes';
import { RecipeForm } from '../recipes/RecipeForm';
import { CountRow } from './CountRow';
import styles from './CookedDialog.module.css';
import ui from '../common/ui.module.css';

const RECENT_DAYS = 28;
const DEFAULT_COUNT = 5; // はじめて作る料理の食数。2回目からは前回と同じ数で始める
// 果物・ヨーグルトはまとめて作らないので、献立で直接選ぶ
const ROLES: RecipeRole[] = [
  ...MEAL_ROLES.filter((role) => role !== '果物・ヨーグルト'),
  OTHER_ROLE,
];

interface Props {
  today: string;
  status: Map<string, CookedStatus>;
  effectiveDates: Map<string, string>;
  onBack?: () => void;
  onSaved: () => void;
  onClose: () => void;
}

/** 作った料理と食数の登録 */
export function CookedForm({ today, status, effectiveDates, onBack, onSaved, onClose }: Props) {
  const { data, addRecipe, addCookedDishes } = useAppData();
  const toast = useToast();
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const [creatingRole, setCreatingRole] = useState<RecipeRole | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(0);
  // 新しい料理の登録から戻ったときに、元の位置から続けられるようにする
  useLayoutEffect(() => {
    if (!creatingRole && scrollRef.current) scrollRef.current.scrollTop = scrollTop.current;
  }, [creatingRole]);

  const ingredientMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, today);
  const notesOf = (recipe: Recipe) =>
    getRecipeNotes(recipe, ingredientMap, effectiveDates, ageMonths, today);
  const recipes = searchRecipes(
    data.recipes,
    '',
    ingredientMap,
    getRecipeUsageMap(data.weekPlans, today, addDays(today, -RECENT_DAYS)),
  );
  const weekMeals = Array.from({ length: 7 }, (_, i) =>
    getDefaultMealCount(addDays(today, i + 1), data.settings.mealCountSchedule),
  ).reduce((sum, n) => sum + n, 0);

  const change = (id: string, count: number) => setCounts(new Map(counts).set(id, count));
  const select = (id: string) =>
    change(id, data.cookedDishes.findLast((c) => c.recipeId === id && c.count > 0)?.count ?? DEFAULT_COUNT);
  const toggle = (id: string) => {
    if (!counts.has(id)) return select(id);
    const next = new Map(counts);
    next.delete(id);
    setCounts(next);
  };

  if (creatingRole) {
    return (
      <RecipeForm
        ingredients={data.ingredients}
        defaultRole={creatingRole}
        onSave={(name, items, role) => {
          const recipe = { id: createId(), name, items, role };
          addRecipe(recipe);
          // 禁止食材を含む料理は登録だけにする
          if (!notesOf(recipe).disabled) select(recipe.id);
          toast(`${name}を登録しました`);
          setCreatingRole(null);
        }}
        onCancel={() => setCreatingRole(null)}
      />
    );
  }

  const added = [...counts].filter(([, count]) => count > 0);

  return (
    <Dialog
      key="form"
      title="作った料理を登録"
      description={`料理を選んで食数を入れます。これから1週間の食事は${weekMeals}食です。`}
      keepOnBackdrop
      onClose={onClose}
    >
      <div ref={scrollRef} className={styles.scroll}>
        {ROLES.map((role) => {
          const list = recipes.filter((r) => (getRecipeRole(r) ?? OTHER_ROLE) === role);
          const picked = list.filter((r) => counts.has(r.id));
          const total = list.reduce(
            (sum, r) => sum + (status.get(r.id)?.left ?? 0) + (counts.get(r.id) ?? 0),
            0,
          );
          return (
            <section key={role} className={styles.section} aria-label={role}>
              <h3 className={styles.heading}>
                {role}
                {total > 0 && <span className={styles.total}>{list.some((r) => status.get(r.id)?.left) ? '残りとあわせて' : '合計'}{total}食</span>}
              </h3>
              <ChoiceChips>
                {list.map((recipe) => {
                  const { notes, disabled } = notesOf(recipe);
                  const left = status.get(recipe.id)?.left ?? 0;
                  return (
                    <ChoiceChip
                      key={recipe.id}
                      label={recipe.name}
                      selected={counts.has(recipe.id)}
                      notes={[
                        ...(left > 0 ? [{ text: `残り${left}食`, tone: 'info' as const }] : []),
                        ...notes,
                      ]}
                      disabled={disabled}
                      onToggle={() => toggle(recipe.id)}
                    />
                  );
                })}
              </ChoiceChips>
              {picked.length > 0 && (
                <ul className={styles.picked}>
                  {picked.map(({ id, name }) => (
                    <CountRow
                      key={id}
                      name={name}
                      count={counts.get(id)!}
                      onChange={(count) => change(id, count)}
                    />
                  ))}
                </ul>
              )}
              <button
                type="button"
                className={styles.create}
                onClick={() => {
                  scrollTop.current = scrollRef.current?.scrollTop ?? 0;
                  setCreatingRole(role);
                }}
              >
                <Icon name="plus" size={14} />
                新しい{role === OTHER_ROLE ? '料理' : role}を登録
              </button>
            </section>
          );
        })}
      </div>
      <DialogFooter>
        {onBack && (
          <button type="button" className={`${ui.button} ${styles.back}`} onClick={onBack}>
            戻る
          </button>
        )}
        <button
          type="button"
          className={ui.primary}
          disabled={added.length === 0}
          onClick={() => {
            addCookedDishes(
              added.map(([recipeId, count]) => ({ id: createId(), recipeId, count, date: today })),
            );
            toast('作った料理を登録しました');
            onSaved();
          }}
        >
          登録
        </button>
      </DialogFooter>
    </Dialog>
  );
}

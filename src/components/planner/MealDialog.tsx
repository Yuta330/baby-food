import { useState } from 'react';
import type { Ingredient, PlanEntry, Recipe } from '../../types';
import { FOOD_CATEGORIES, MEAL_LABELS, MEAL_ROLES } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { getCookedStatus } from '../../utils/cooked';
import { addDays, formatMonthDay, getAgeInMonths, getDayLabel } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import {
  copyMealEntries,
  createRecipeEntries,
  getPresentCategories,
  getMealEntries,
  resolveRecipeName,
  splitMealEntries,
} from '../../utils/mealEntries';
import {
  getRecipeUsageMap,
  normalizeText,
  searchRecipes,
} from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { CategoryPip } from '../common/CategoryMark';
import { ChoiceChip, ChoiceChips, IngredientChips, type ChoiceNote } from '../common/ChoiceChip';
import { SearchInput } from '../common/SearchInput';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { RecipeForm } from '../recipes/RecipeForm';
import { OneTimeDishForm } from './OneTimeDishForm';
import { getRecipeNotes } from './recipeNotes';
import styles from './MealDialog.module.css';
import ui from '../common/ui.module.css';

const RECENT_DAYS = 28; // 「よく使う」の集計期間。月齢が進んで食べなくなった料理を上位に残さない
const RECIPE_LIMIT = 12;

interface Props {
  weekStartDate: string;
  date: string;
  today: string;
  mealIndex: number;
  entries: PlanEntry[]; // この食事に今入っている内容
  ingredientMap: Map<string, Ingredient>;
  effectiveDates: Map<string, string>;
  onClose: () => void;
}

/** 1食分の献立をまとめて入力する。タップするとその場で保存され、画面は開いたままになる */
export function MealDialog({
  weekStartDate,
  date,
  today,
  mealIndex,
  entries,
  ingredientMap,
  effectiveDates,
  onClose,
}: Props) {
  const { data, addEntries, addRecipe, deleteEntry } = useAppData();
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [creatingRecipe, setCreatingRecipe] = useState(false);
  const [creatingOneTime, setCreatingOneTime] = useState(false);
  // 外した内容。押し間違えて戻したときに、その日だけの変更やグラム数も元どおりにする
  const [removed, setRemoved] = useState<ReadonlyMap<string, PlanEntry[]>>(new Map());

  const ageMonths = getAgeInMonths(data.settings.babyBirthday, date);
  const recipeMap = new Map(data.recipes.map((r) => [r.id, r]));
  const { groups, singles } = splitMealEntries(entries);
  const selectedRecipeIds = new Set(groups.map((g) => g.recipeId));
  const selectedIngredientIds = new Set(singles.map((e) => e.ingredientId));
  const categories = getPresentCategories(entries, ingredientMap);

  const add = (added: PlanEntry[]) => addEntries(weekStartDate, date, mealIndex, added);

  const toggle = (id: string, current: PlanEntry[], create: () => PlanEntry[]) => {
    if (current.length > 0) {
      setRemoved((prev) => new Map(prev).set(id, current));
      current.forEach((e) => deleteEntry(weekStartDate, date, mealIndex, e.id));
    } else {
      add(removed.get(id) ?? create());
    }
  };

  const copySources = [{ label: `前の日の${MEAL_LABELS[mealIndex]}`, date: addDays(date, -1) }]
    .map(({ label, date: sourceDate }) => {
      const source = getMealEntries(data.weekPlans, sourceDate, mealIndex);
      const contents = splitMealEntries(source);
      return {
        label,
        names: [
          ...contents.groups.map((g) => resolveRecipeName(g, recipeMap)),
          ...contents.singles.map(
            (e) => ingredientMap.get(e.ingredientId)?.name ?? '(削除された食材)',
          ),
        ].join('、'),
        added: copyMealEntries(source, entries, ingredientMap, ageMonths),
      };
    })
    .filter(({ names }) => names !== '');

  const notesOf = (recipe: Recipe) =>
    getRecipeNotes(recipe, ingredientMap, effectiveDates, ageMonths, date);

  const getIngredientNotes = (ingredient: Ingredient): ChoiceNote[] => {
    const notes: ChoiceNote[] = [];
    const status = getRecommendationStatus(ingredient, ageMonths);
    if (status === 'forbidden') {
      notes.push({ text: `禁止 ${ingredient.minAgeMonths}ヶ月から`, tone: 'danger' });
    } else if (status === 'notYetRecommended') {
      notes.push({ text: `${ingredient.minAgeMonths}ヶ月から`, tone: 'info' });
    }
    const firstDate = effectiveDates.get(ingredient.id);
    if (!firstDate || firstDate >= date) notes.push({ text: '初', tone: 'first' });
    return notes;
  };

  const keyword = normalizeText(query);
  // この日の献立は集計に入れない(タップするたびに並び順が変わるのを防ぐ)
  const usage = getRecipeUsageMap(
    data.weekPlans,
    addDays(date, -1),
    addDays(date, -RECENT_DAYS),
  );
  const recipes = searchRecipes(data.recipes, query, ingredientMap, usage);
  const cookedStatus = getCookedStatus(
    data.cookedDishes,
    data.weekPlans,
    weekStartDate < today ? weekStartDate : today,
    date,
  );
  const isCooked = (id: string) =>
    (cookedStatus.get(id)?.left ?? 0) > 0 ||
    groups.some((g) => g.recipeId === id && g.entries.some((e) => e.cookedId)) ||
    removed.get(id)?.some((e) => e.cookedId) === true;
  const roleOrder = (recipe: Recipe) => {
    const index = MEAL_ROLES.findIndex((role) => role === getRecipeRole(recipe));
    return index === -1 ? MEAL_ROLES.length : index;
  };
  const cookedRecipes = recipes
    .filter((r) => isCooked(r.id))
    .sort((a, b) => roleOrder(a) - roleOrder(b));
  const otherRecipes = recipes.filter((r) => !isCooked(r.id));
  const visibleRecipes =
    keyword || showAll
      ? otherRecipes
      : otherRecipes.filter(
          (r, i) => i < RECIPE_LIMIT || selectedRecipeIds.has(r.id) || removed.has(r.id),
        );
  const ingredients = data.ingredients.filter((i) => normalizeText(i.name).includes(keyword));

  const renderRecipe = (recipe: Recipe) => {
    const { notes, disabled } = notesOf(recipe);
    const current = groups.filter((g) => g.recipeId === recipe.id).flatMap((g) => g.entries);
    const cooked = cookedStatus.get(recipe.id);
    const isOver =
      cooked?.left === 0 && cooked.planned > 0 && current.length > 0 && !current.some((e) => e.cookedId);
    const cookedNotes: ChoiceNote[] = isCooked(recipe.id)
      ? [{ text: `あと${cooked?.left ?? 0}食`, tone: 'info' }]
      : isOver
        ? [{ text: '作った数より多い', tone: 'info' }]
        : [];
    return (
      <ChoiceChip
        key={recipe.id}
        label={recipe.name}
        selected={current.length > 0}
        notes={[...cookedNotes, ...notes]}
        disabled={disabled && current.length === 0}
        onToggle={() =>
          toggle(recipe.id, current, () => createRecipeEntries(recipe, ingredientMap))
        }
      />
    );
  };

  const isForbidden = (i: Ingredient) => getRecommendationStatus(i, ageMonths) === 'forbidden';
  const dateLabel = `${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)})`;
  // この回だけのメニュー。外したものも、戻せるように閉じるまで並べておく
  const oneTimeGroups = splitMealEntries([
    ...entries,
    ...[...removed.values()].flat().filter((e) => !entries.some((entry) => entry.id === e.id)),
  ]).groups.filter((g) => !g.recipeId);

  if (creatingOneTime) {
    return (
      <OneTimeDishForm
        description={`${dateLabel} ${MEAL_LABELS[mealIndex]}だけに入れます。料理の一覧には残りません。`}
        ingredients={data.ingredients}
        defaultName={query.trim()}
        getNotes={getIngredientNotes}
        isDisabled={isForbidden}
        onSave={(added) => {
          add(added);
          setQuery('');
          setCreatingOneTime(false);
        }}
        onCancel={() => setCreatingOneTime(false)}
      />
    );
  }

  if (creatingRecipe) {
    return (
      <RecipeForm
        ingredients={data.ingredients}
        defaultName={query.trim()}
        onSave={(name, items, role) => {
          const recipe = { id: createId(), name, items, role };
          addRecipe(recipe);
          // 禁止食材を含む料理は登録だけにして、献立には入れない
          if (!notesOf(recipe).disabled) {
            add(createRecipeEntries(recipe, ingredientMap));
            setQuery('');
          } else {
            setQuery(name);
          }
          setCreatingRecipe(false);
        }}
        onCancel={() => setCreatingRecipe(false)}
      />
    );
  }

  return (
    <Dialog
      title={`${MEAL_LABELS[mealIndex]}の献立`}
      description={dateLabel}
      onClose={onClose}
    >
      {copySources.length > 0 && (
        <div className={styles.copies}>
          {copySources.map(({ label, names, added }) => (
            <button
              key={label}
              type="button"
              className={styles.copy}
              disabled={added.length === 0}
              onClick={() => add(added)}
            >
              <Icon name={added.length === 0 ? 'check' : 'copy'} />
              <span className={styles.copyText}>
                {label}と同じ
                <span className={styles.copyDetail}>{names}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <SearchInput
        label="料理・食材を検索"
        placeholder="料理名・食材名で絞り込み"
        value={query}
        onChange={setQuery}
      />

      <div className={styles.choices}>
        {oneTimeGroups.length > 0 && (
          <div className={styles.cooked}>
            <h3 className={styles.heading}>この回だけのメニュー</h3>
            <ChoiceChips>
              {oneTimeGroups.map((g) => {
                const current = entries.filter((e) => e.recipeGroupId === g.recipeGroupId);
                return (
                  <ChoiceChip
                    key={g.recipeGroupId}
                    label={resolveRecipeName(g, recipeMap)}
                    selected={current.length > 0}
                    onToggle={() => toggle(g.recipeGroupId, current, () => [])}
                  />
                );
              })}
            </ChoiceChips>
          </div>
        )}
        {cookedRecipes.length > 0 && (
          <div className={styles.cooked}>
            <h3 className={styles.heading}>作った料理</h3>
            <ChoiceChips>{cookedRecipes.map(renderRecipe)}</ChoiceChips>
          </div>
        )}
        <h3 className={styles.heading}>{cookedRecipes.length > 0 ? 'そのほかの料理' : '料理'}</h3>
        <ChoiceChips>{visibleRecipes.map(renderRecipe)}</ChoiceChips>
        <div className={styles.actions}>
          {visibleRecipes.length < otherRecipes.length && (
            <button type="button" className={styles.action} onClick={() => setShowAll(true)}>
              すべての料理を表示({otherRecipes.length})
            </button>
          )}
          <button type="button" className={styles.action} onClick={() => setCreatingRecipe(true)}>
            <Icon name="plus" size={14} />
            {keyword ? `「${query.trim()}」を新しい料理として登録` : '新しい料理を登録'}
          </button>
          <button type="button" className={styles.action} onClick={() => setCreatingOneTime(true)}>
            <Icon name="plus" size={14} />
            {keyword ? `「${query.trim()}」をこの回だけ入れる` : 'この回だけのメニューを入れる'}
          </button>
        </div>

        {ingredients.length > 0 && <h3 className={styles.heading}>食材だけ入れる</h3>}
        <IngredientChips
          ingredients={ingredients}
          selectedIds={selectedIngredientIds}
          getNotes={getIngredientNotes}
          isDisabled={isForbidden}
          onToggle={({ id }) =>
            toggle(
              id,
              singles.filter((e) => e.ingredientId === id),
              () => [{ id: createId(), ingredientId: id }],
            )
          }
        />
      </div>

      <DialogFooter>
        <div className={styles.balance}>
          {FOOD_CATEGORIES.map((category) => (
            <CategoryPip
              key={category}
              category={category}
              filled={categories.has(category)}
              label={`${category}${categories.has(category) ? 'あり' : 'なし'}`}
            />
          ))}
        </div>
        <button type="button" className={ui.primary} onClick={onClose}>
          完了
        </button>
      </DialogFooter>
    </Dialog>
  );
}

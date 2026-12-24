import { useState } from 'react';
import type { FoodCategory, Ingredient, PlanEntry } from '../../types';
import { FOOD_CATEGORIES, GRAM_STEP, MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getAgeInMonths, getDayLabel } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getEntryCategory, toBaseGrams, type RecipeGroup } from '../../utils/mealEntries';
import { getRecipeCautions, getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { Icon } from '../common/Icon';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import { RecipeForm } from '../recipes/RecipeForm';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

const RECIPE_TAB = '料理';
type EntryTab = FoodCategory | typeof RECIPE_TAB;

interface Props {
  weekStartDate: string;
  date: string;
  today: string;
  mealIndex: number;
  mealEntries: PlanEntry[];
  ingredientMap: Map<string, Ingredient>;
  effectiveDates: Map<string, string>;
  initial?: PlanEntry; // 指定時は編集
  group?: RecipeGroup; // 指定時は、献立に入れた料理の中の食材を追加・編集
  onClose: () => void;
}

interface Option {
  id: string;
  name: string;
  detail?: string;
  notes: { text: string; tone: 'info' | 'first' | 'danger' }[];
  disabled: boolean;
  defaultGrams: number;
}

const NOTE_CLASS = { info: ui.badge, first: ui.badgeFirst, danger: ui.badgeDanger };

export function EntryDialog({
  weekStartDate,
  date,
  today,
  mealIndex,
  mealEntries,
  ingredientMap,
  effectiveDates,
  initial,
  group,
  onClose,
}: Props) {
  const { data, addEntry, addEntries, addRecipe, updateEntry, deleteEntry } = useAppData();
  const toast = useToast();
  const initialCategory = initial && getEntryCategory(initial, ingredientMap);

  const [tab, setTab] = useState<EntryTab>(() => {
    if (initialCategory) return initialCategory;
    if (!group) return RECIPE_TAB;
    // 料理に食材を足すときは、その食事にまだ入っていない食品群から選べるようにする
    const present = new Set(mealEntries.map((e) => getEntryCategory(e, ingredientMap)));
    return FOOD_CATEGORIES.find((c) => !present.has(c)) ?? '赤';
  });
  const [selectedId, setSelectedId] = useState(initial?.ingredientId ?? '');
  const [grams, setGrams] = useState<number | undefined>(initial?.grams);
  const [query, setQuery] = useState('');
  const [creatingRecipe, setCreatingRecipe] = useState(false);

  const ageMonths = getAgeInMonths(data.settings.babyBirthday, date);
  const isRecipe = tab === RECIPE_TAB;

  const ingredientOptions = (category: FoodCategory): Option[] =>
    data.ingredients
      .filter((i) => i.category === category)
      .map((i) => {
        const status = getRecommendationStatus(i, ageMonths);
        const forbidden = status === 'forbidden';
        return {
          id: i.id,
          name: i.name,
          notes:
            status === 'recommended'
              ? []
              : [
                  {
                    text: `${forbidden ? '禁止 ' : ''}${i.minAgeMonths}ヶ月から`,
                    tone: forbidden ? 'danger' : 'info',
                  },
                ],
          disabled: forbidden && i.id !== initial?.ingredientId,
          defaultGrams: i.defaultGrams || GRAM_STEP,
        };
      });

  const availableRecipeItems = (recipeId: string) =>
    (data.recipes.find((r) => r.id === recipeId)?.items ?? []).filter((item) =>
      ingredientMap.has(item.ingredientId),
    );

  const recipeOptions = (): Option[] =>
    searchRecipes(
      data.recipes,
      query,
      ingredientMap,
      getRecipeUsageMap(data.weekPlans, today),
    ).map((recipe) => {
      const items = availableRecipeItems(recipe.id);
      const names = (list: Ingredient[]) => list.map((i) => i.name).join('、');
      const { forbidden, notYetRecommended, firstTime } = getRecipeCautions(
        recipe,
        ingredientMap,
        effectiveDates,
        ageMonths,
        date,
      );
      const notes: Option['notes'] = [];
      if (items.length === 0) notes.push({ text: '食材がすべて削除済み', tone: 'info' });
      if (forbidden.length > 0) notes.push({ text: `禁止: ${names(forbidden)}`, tone: 'danger' });
      if (notYetRecommended.length > 0) {
        notes.push({ text: `まだ早い: ${names(notYetRecommended)}`, tone: 'info' });
      }
      if (firstTime.length > 0) {
        notes.push({ text: `はじめて: ${names(firstTime)}`, tone: 'first' });
      }
      return {
        id: recipe.id,
        name: recipe.name,
        detail: items.map((item) => ingredientMap.get(item.ingredientId)?.name).join('、'),
        notes,
        disabled: items.length === 0 || forbidden.length > 0,
        defaultGrams: items.reduce((sum, item) => sum + item.grams, 0),
      };
    });

  const options = isRecipe ? recipeOptions() : ingredientOptions(tab);
  const selected = options.find((o) => o.id === selectedId);
  const canSave = selected !== undefined && !selected.disabled && grams !== undefined && grams > 0;

  const handleTabChange = (next: EntryTab) => {
    setTab(next);
    // 編集中の食材がある食品群に戻ったら、元の選択を復元する
    setSelectedId(initial && next === initialCategory ? initial.ingredientId : '');
  };

  const handleSave = () => {
    if (!canSave) return;
    if (isRecipe) {
      const items = availableRecipeItems(selectedId);
      const defaultTotal = items.reduce((sum, item) => sum + item.grams, 0);
      const recipeGroupId = createId();
      addEntries(
        weekStartDate,
        date,
        mealIndex,
        items.map((item) => ({
          id: createId(),
          ingredientId: item.ingredientId,
          grams: Math.max(1, Math.round(item.grams * (grams / defaultTotal))),
          recipeId: selectedId,
          recipeGroupId,
          baseGrams: item.grams,
        })),
      );
    } else if (initial) {
      updateEntry(weekStartDate, date, mealIndex, {
        ...initial,
        ingredientId: selectedId,
        grams,
        baseGrams:
          initial.baseGrams === undefined
            ? undefined
            : toBaseGrams(group?.entries.filter((e) => e.id !== initial.id) ?? [], grams),
      });
    } else {
      addEntry(weekStartDate, date, mealIndex, {
        id: createId(),
        ingredientId: selectedId,
        grams,
        ...(group && {
          recipeId: group.recipeId,
          recipeName: group.entries[0].recipeName,
          recipeGroupId: group.recipeGroupId,
          baseGrams: toBaseGrams(group.entries, grams),
        }),
      });
    }
    const name = selected.name;
    toast(initial ? `${name}を保存しました` : `${name}を追加しました`);
    onClose();
  };

  if (creatingRecipe) {
    return (
      <RecipeForm
        ingredients={data.ingredients}
        defaultName={query.trim()}
        onSave={(name, items) => {
          const recipe = { id: createId(), name, items };
          addRecipe(recipe);
          // 登録した料理を選んだ状態で戻り、量を確かめてから献立に追加できるようにする
          setQuery(name);
          setSelectedId(recipe.id);
          setGrams(items.reduce((sum, item) => sum + item.grams, 0));
          setCreatingRecipe(false);
        }}
        onCancel={() => setCreatingRecipe(false)}
      />
    );
  }

  return (
    <Dialog
      title={initial ? '食材を編集' : group ? '料理に食材を足す' : '料理・食材を追加'}
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}`}
      onClose={onClose}
    >
      <Segmented<EntryTab>
        label="種類"
        options={initial || group ? FOOD_CATEGORIES : [RECIPE_TAB, ...FOOD_CATEGORIES]}
        value={tab}
        onChange={handleTabChange}
      />

      {isRecipe && data.recipes.length > 0 && (
        <input
          type="search"
          className={`${ui.input} ${styles.search}`}
          aria-label="料理を検索"
          placeholder="料理名・食材名で検索"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedId('');
          }}
        />
      )}

      <div className={styles.options}>
        {options.length === 0 && (
          <p className={styles.empty}>
            {isRecipe
              ? data.recipes.length === 0
                ? '料理がまだありません。下のボタンから登録できます。'
                : '見つかりませんでした。下のボタンから新しく登録できます。'
              : 'この食品群の食材がまだありません。「食材マスタ」から追加してください。'}
          </p>
        )}
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.option}
            aria-pressed={option.id === selectedId}
            disabled={option.disabled}
            onClick={() => {
              setSelectedId(option.id);
              if (!initial) setGrams(option.defaultGrams);
            }}
          >
            <span className={styles.optionText}>
              {option.name}
              {option.detail && <span className={styles.detail}>{option.detail}</span>}
              {option.notes.map((note) => (
                <span key={note.text} className={`${NOTE_CLASS[note.tone]} ${styles.note}`}>
                  {note.text}
                </span>
              ))}
            </span>
            {option.id === selectedId && <Icon name="check" />}
          </button>
        ))}
      </div>

      {isRecipe && (
        <button type="button" className={styles.create} onClick={() => setCreatingRecipe(true)}>
          <Icon name="plus" size={14} />
          新しい料理を登録
        </button>
      )}

      {selectedId && (
        <div className={styles.grams}>
          {isRecipe ? '合計グラム数' : 'グラム数'}
          <GramsStepper
            label={isRecipe ? '合計グラム数' : 'グラム数'}
            value={grams}
            onChange={setGrams}
            max={isRecipe ? Infinity : undefined}
            placeholder="0"
          />
        </div>
      )}

      <DialogFooter>
        {initial && (
          <button
            type="button"
            className={ui.danger}
            data-align="start"
            onClick={() => {
              deleteEntry(weekStartDate, date, mealIndex, initial.id);
              toast('削除しました');
              onClose();
            }}
          >
            削除
          </button>
        )}
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button type="button" className={ui.primary} disabled={!canSave} onClick={handleSave}>
          {initial ? '保存' : '追加'}
        </button>
      </DialogFooter>
    </Dialog>
  );
}

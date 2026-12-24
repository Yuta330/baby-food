import { useState } from 'react';
import type { FoodCategory, Ingredient, PlanEntry } from '../../types';
import { FOOD_CATEGORIES, GRAM_STEP, MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getAgeInMonths, getDayLabel } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getEntryCategory } from '../../utils/mealEntries';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { Icon } from '../common/Icon';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

const RECIPE_TAB = '料理';
type EntryTab = FoodCategory | typeof RECIPE_TAB;

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  mealEntries: PlanEntry[];
  ingredientMap: Map<string, Ingredient>;
  initial?: PlanEntry; // 指定時は編集
  onClose: () => void;
}

interface Option {
  id: string;
  name: string;
  note?: string;
  forbidden: boolean;
  disabled: boolean;
  defaultGrams: number;
}

export function EntryDialog({
  weekStartDate,
  date,
  mealIndex,
  mealEntries,
  ingredientMap,
  initial,
  onClose,
}: Props) {
  const { data, addEntry, addEntries, updateEntry, deleteEntry } = useAppData();
  const toast = useToast();
  const initialCategory = initial && getEntryCategory(initial, ingredientMap);

  const [tab, setTab] = useState<EntryTab>(() => {
    if (initialCategory) return initialCategory;
    // 追加時は、その食事にまだ入っていない食品群から選べるようにする
    const present = new Set(mealEntries.map((e) => getEntryCategory(e, ingredientMap)));
    return FOOD_CATEGORIES.find((c) => !present.has(c)) ?? '赤';
  });
  const [selectedId, setSelectedId] = useState(initial?.ingredientId ?? '');
  const [grams, setGrams] = useState<number | undefined>(initial?.grams);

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
          note:
            status === 'recommended'
              ? undefined
              : `${forbidden ? '禁止 ' : ''}${i.minAgeMonths}ヶ月から`,
          forbidden,
          disabled: forbidden && i.id !== initial?.ingredientId,
          defaultGrams: i.defaultGrams || GRAM_STEP,
        };
      });

  const availableRecipeItems = (recipeId: string) =>
    (data.recipes.find((r) => r.id === recipeId)?.items ?? []).filter((item) =>
      ingredientMap.has(item.ingredientId),
    );

  const recipeOptions = (): Option[] =>
    data.recipes.map((recipe) => {
      const items = availableRecipeItems(recipe.id);
      const forbiddenNames = items
        .map((item) => ingredientMap.get(item.ingredientId))
        .filter((i) => i !== undefined)
        .filter((i) => getRecommendationStatus(i, ageMonths) === 'forbidden')
        .map((i) => i.name);
      return {
        id: recipe.id,
        name: recipe.name,
        note:
          items.length === 0
            ? '食材がすべて削除済み'
            : forbiddenNames.length > 0
              ? `${forbiddenNames.join('、')}が禁止`
              : undefined,
        forbidden: forbiddenNames.length > 0,
        disabled: items.length === 0 || forbiddenNames.length > 0,
        defaultGrams: items.reduce((sum, item) => sum + item.grams, 0),
      };
    });

  const options = isRecipe ? recipeOptions() : ingredientOptions(tab);
  const canSave = selectedId !== '' && grams !== undefined && grams > 0;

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
        baseGrams: initial.baseGrams === undefined ? undefined : grams,
      });
    } else {
      addEntry(weekStartDate, date, mealIndex, { id: createId(), ingredientId: selectedId, grams });
    }
    const name = options.find((o) => o.id === selectedId)?.name ?? '食材';
    toast(initial ? `${name}を保存しました` : `${name}を追加しました`);
    onClose();
  };

  return (
    <Dialog
      title={initial ? '食材を編集' : '食材・料理を追加'}
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}`}
      onClose={onClose}
    >
      <Segmented<EntryTab>
        label="種類"
        options={initial ? FOOD_CATEGORIES : [...FOOD_CATEGORIES, RECIPE_TAB]}
        value={tab}
        onChange={handleTabChange}
      />

      <div className={styles.options}>
        {options.length === 0 && (
          <p className={styles.empty}>
            {isRecipe
              ? '料理がまだありません。「料理マスタ」から追加してください。'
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
            {option.name}
            {option.note && (
              <span className={option.forbidden ? ui.badgeDanger : ui.badge}>{option.note}</span>
            )}
            {option.id === selectedId && <Icon name="check" />}
          </button>
        ))}
      </div>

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

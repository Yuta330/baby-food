import { useState } from 'react';
import type { FoodCategory, Ingredient, PlanEntry } from '../../types';
import { FOOD_CATEGORIES, MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getAgeInMonths, getDayLabel } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getEntryCategory, getPresentCategories, type RecipeGroup } from '../../utils/mealEntries';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { Icon } from '../common/Icon';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  mealEntries: PlanEntry[];
  ingredientMap: Map<string, Ingredient>;
  initial?: PlanEntry; // 指定時は編集
  group?: RecipeGroup; // 指定時は、献立に入れた料理の中の食材を追加・編集
  onClose: () => void;
}

interface Option {
  id: string;
  name: string;
  notes: { text: string; tone: 'info' | 'danger' }[];
  disabled: boolean;
}

const NOTE_CLASS = { info: ui.badge, danger: ui.badgeDanger };

/** 食材1つの編集と、献立に入れた料理への食材の追加。1食分の入力はMealDialogで行う */
export function EntryDialog({
  weekStartDate,
  date,
  mealIndex,
  mealEntries,
  ingredientMap,
  initial,
  group,
  onClose,
}: Props) {
  const { data, addEntry, updateEntry, deleteEntry } = useAppData();
  const toast = useToast();
  const initialCategory = initial && getEntryCategory(initial, ingredientMap);

  const [tab, setTab] = useState<FoodCategory>(() => {
    if (initialCategory) return initialCategory;
    // 料理に食材を足すときは、その食事にまだ入っていない食品群から選べるようにする
    const present = getPresentCategories(mealEntries, ingredientMap);
    return FOOD_CATEGORIES.find((c) => !present.has(c)) ?? '赤';
  });
  const [selectedId, setSelectedId] = useState(initial?.ingredientId ?? '');
  const [grams, setGrams] = useState<number | undefined>(initial?.grams);

  const ageMonths = getAgeInMonths(data.settings.babyBirthday, date);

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
        };
      });

  const options = ingredientOptions(tab);
  const selected = options.find((o) => o.id === selectedId);
  const canSave = selected !== undefined && !selected.disabled;

  const handleTabChange = (next: FoodCategory) => {
    setTab(next);
    // 編集中の食材がある食品群に戻ったら、元の選択を復元する
    setSelectedId(initial && next === initialCategory ? initial.ingredientId : '');
  };

  const handleSave = () => {
    if (!canSave) return;
    if (initial) {
      updateEntry(weekStartDate, date, mealIndex, {
        ...initial,
        ingredientId: selectedId,
        grams: grams || undefined,
      });
    } else {
      addEntry(weekStartDate, date, mealIndex, {
        id: createId(),
        ingredientId: selectedId,
        grams: grams || undefined,
        ...(group && {
          recipeId: group.recipeId,
          recipeName: group.entries[0].recipeName,
          recipeGroupId: group.recipeGroupId,
          cookedId: group.entries[0].cookedId,
        }),
      });
    }
    const name = selected.name;
    toast(initial ? `${name}を保存しました` : `${name}を追加しました`);
    onClose();
  };

  return (
    <Dialog
      title={initial ? '食材を編集' : '料理に食材を足す'}
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}`}
      onClose={onClose}
    >
      <Segmented
        label="食品群"
        options={FOOD_CATEGORIES}
        value={tab}
        onChange={handleTabChange}
      />

      <div className={styles.options}>
        {options.length === 0 && (
          <p className={styles.empty}>
            この食品群の食材がまだありません。「料理・食材」の画面から追加してください。
          </p>
        )}
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.option}
            aria-pressed={option.id === selectedId}
            disabled={option.disabled}
            onClick={() => setSelectedId(option.id)}
          >
            <span className={styles.optionText}>
              {option.name}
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

      {selectedId && (
        <div className={styles.grams}>
          グラム数(任意)
          <GramsStepper label="グラム数" value={grams} onChange={setGrams} />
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

import { useState } from 'react';
import type { Ingredient } from '../../types';
import { MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getDayLabel } from '../../utils/date';
import { getEntryCategory, sortByCategory, type RecipeGroup } from '../../utils/mealEntries';
import { CategoryDot } from '../common/CategoryMark';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { Icon } from '../common/Icon';
import { useToast } from '../common/Toast';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  group: RecipeGroup;
  name: string;
  ingredientMap: Map<string, Ingredient>;
  onOpenEntry: (entryId?: string) => void; // 引数なしは食材の追加
  onClose: () => void;
}

/** 献立に入れた1皿分の料理。全体の量の変更、食材の増減、削除を行う */
export function RecipeGroupDialog({
  weekStartDate,
  date,
  mealIndex,
  group,
  name,
  ingredientMap,
  onOpenEntry,
  onClose,
}: Props) {
  const { deleteRecipeGroup, rescaleRecipeGroup } = useAppData();
  const toast = useToast();
  const currentTotal = group.entries.reduce((sum, e) => sum + e.grams, 0);
  const [grams, setGrams] = useState<number | undefined>(currentTotal);
  const canSave = grams !== undefined && grams > 0;

  const saveTotal = () => {
    if (!canSave || grams === currentTotal) return;
    const baseTotal = group.entries.reduce((sum, e) => sum + (e.baseGrams ?? e.grams), 0);
    const multiplier = baseTotal > 0 ? grams / baseTotal : 1;
    rescaleRecipeGroup(weekStartDate, date, mealIndex, group.recipeGroupId, multiplier);
  };

  // 食材の画面へ移る前に、変更した合計グラム数を失わないよう保存する
  const openEntry = (entryId?: string) => {
    saveTotal();
    onOpenEntry(entryId);
  };

  return (
    <Dialog
      title={name}
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}`}
      onClose={onClose}
    >
      <ul>
        {sortByCategory(group.entries, ingredientMap).map((entry) => (
          <li key={entry.id}>
            <button type="button" className={styles.item} onClick={() => openEntry(entry.id)}>
              <CategoryDot category={getEntryCategory(entry, ingredientMap)} />
              {ingredientMap.get(entry.ingredientId)?.name ?? '(削除された食材)'}
              <span className={styles.itemGrams}>{entry.grams}g</span>
              <Icon name="chevronRight" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.create} onClick={() => openEntry()}>
        <Icon name="plus" size={14} />
        この日だけ食材を足す
      </button>
      <div className={styles.grams}>
        合計グラム数
        <GramsStepper
          label="合計グラム数"
          value={grams}
          onChange={setGrams}
          max={Infinity}
          placeholder="0"
        />
      </div>
      <p className={styles.hint}>合計を変えると、食材の量も同じ割合で変わります。</p>
      <DialogFooter>
        <button
          type="button"
          className={ui.danger}
          data-align="start"
          onClick={() => {
            deleteRecipeGroup(weekStartDate, date, mealIndex, group.recipeGroupId);
            toast(`${name}を削除しました`);
            onClose();
          }}
        >
          料理を削除
        </button>
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={!canSave}
          onClick={() => {
            saveTotal();
            toast(`${name}を保存しました`);
            onClose();
          }}
        >
          保存
        </button>
      </DialogFooter>
    </Dialog>
  );
}

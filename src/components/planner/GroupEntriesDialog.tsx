import { useState } from 'react';
import type { Ingredient, PlanEntry } from '../../types';
import { MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getDayLabel } from '../../utils/date';
import { createId } from '../../utils/id';
import { getEntryCategory } from '../../utils/mealEntries';
import { CategoryDot } from '../common/CategoryMark';
import { Dialog, DialogFooter } from '../common/Dialog';
import { useToast } from '../common/Toast';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  entries: PlanEntry[]; // 単品で入っている食材
  ingredientMap: Map<string, Ingredient>;
  onClose: () => void;
}

/** 単品で入れた食材を1つの料理にまとめ、料理マスタにも登録する */
export function GroupEntriesDialog({
  weekStartDate,
  date,
  mealIndex,
  entries,
  ingredientMap,
  onClose,
}: Props) {
  const { groupEntriesAsRecipe } = useAppData();
  const toast = useToast();
  // 削除済みの食材は料理マスタに登録できないため選ばせない
  const candidates = entries.filter((e) => ingredientMap.has(e.ingredientId));
  const [name, setName] = useState('');
  const [checkedIds, setCheckedIds] = useState(() => new Set(candidates.map((e) => e.id)));
  const checked = candidates.filter((e) => checkedIds.has(e.id));
  const canSave = name.trim() !== '' && checked.length > 0;

  const toggle = (id: string) =>
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Dialog
      title="単品を料理にまとめる"
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}。料理マスタにも登録され、次から選べます。`}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSave) return;
          groupEntriesAsRecipe(
            weekStartDate,
            date,
            mealIndex,
            checked.map((entry) => entry.id),
            {
              id: createId(),
              name: name.trim(),
              items: checked.map(({ ingredientId, grams }) => ({ ingredientId, grams })),
            },
          );
          toast(`${name.trim()}を登録しました`);
          onClose();
        }}
      >
        <label className={ui.field}>
          料理名
          <input
            type="text"
            className={ui.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-autofocus
          />
        </label>
        <ul>
          {candidates.map((entry) => (
            <li key={entry.id}>
              <label className={styles.item}>
                <input
                  type="checkbox"
                  checked={checkedIds.has(entry.id)}
                  onChange={() => toggle(entry.id)}
                />
                <CategoryDot category={getEntryCategory(entry, ingredientMap)} />
                {ingredientMap.get(entry.ingredientId)?.name}
                <span className={styles.itemGrams}>{entry.grams}g</span>
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <button type="button" className={ui.button} onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" className={ui.primary} disabled={!canSave}>
            まとめる
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

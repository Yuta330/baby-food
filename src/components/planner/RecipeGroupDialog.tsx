import { useState } from 'react';
import { MEAL_LABELS } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { formatMonthDay, getDayLabel } from '../../utils/date';
import type { RecipeGroup } from '../../utils/mealEntries';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { useToast } from '../common/Toast';
import styles from './EntryDialog.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  group: RecipeGroup;
  name: string;
  onClose: () => void;
}

/** 料理として追加した食材を、まとめて増減・削除する */
export function RecipeGroupDialog({
  weekStartDate,
  date,
  mealIndex,
  group,
  name,
  onClose,
}: Props) {
  const { deleteRecipeGroup, rescaleRecipeGroup } = useAppData();
  const toast = useToast();
  const [grams, setGrams] = useState<number | undefined>(() =>
    group.entries.reduce((sum, e) => sum + e.grams, 0),
  );
  const canSave = grams !== undefined && grams > 0;

  return (
    <Dialog
      title={name}
      description={`${formatMonthDay(date)}(${getDayLabel(date, weekStartDate)}) ${MEAL_LABELS[mealIndex]}・食材${group.entries.length}件。それぞれの量は同じ割合で変わります。`}
      onClose={onClose}
    >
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
          まとめて削除
        </button>
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={!canSave}
          onClick={() => {
            if (!canSave) return;
            const baseTotal = group.entries.reduce((sum, e) => sum + (e.baseGrams ?? e.grams), 0);
            const multiplier = baseTotal > 0 ? grams / baseTotal : 1;
            rescaleRecipeGroup(weekStartDate, date, mealIndex, group.recipeGroupId, multiplier);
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

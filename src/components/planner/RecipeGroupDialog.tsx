import { useState } from 'react';
import type { Ingredient } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { hasIngredient, setGroupIngredients, type RecipeGroup } from '../../utils/mealEntries';
import type { ChoiceNote } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { IngredientPicker } from '../common/IngredientPicker';
import { useToast } from '../common/Toast';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  date: string;
  mealIndex: number;
  dateLabel: string;
  group: RecipeGroup;
  name: string;
  getNotes: (ingredient: Ingredient) => ChoiceNote[];
  isForbidden: (ingredient: Ingredient) => boolean;
  onClose: () => void;
}

/** 献立に入れた1皿分の料理。この食事だけの食材の増減と、献立から外す操作を行う */
export function RecipeGroupDialog({
  weekStartDate,
  date,
  mealIndex,
  dateLabel,
  group,
  name,
  getNotes,
  isForbidden,
  onClose,
}: Props) {
  const { data, updateRecipeGroup } = useAppData();
  const toast = useToast();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(group.entries.filter(hasIngredient).map((e) => e.ingredientId)),
  );
  const entries = setGroupIngredients(group, selectedIds);

  return (
    <Dialog
      title={name}
      description={`${dateLabel}の食材です。料理の一覧は変わりません。`}
      onClose={onClose}
    >
      <div className={ui.field}>
        <IngredientPicker
          ingredients={data.ingredients}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          getNotes={getNotes}
          isDisabled={isForbidden}
          message="食材を選んでいません"
        />
      </div>
      <DialogFooter>
        <button
          type="button"
          className={ui.danger}
          data-align="start"
          onClick={() => {
            updateRecipeGroup(weekStartDate, date, mealIndex, group.recipeGroupId, []);
            toast(`${name}を献立から外しました`);
            onClose();
          }}
        >
          献立から外す
        </button>
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={entries.length === 0}
          onClick={() => {
            updateRecipeGroup(weekStartDate, date, mealIndex, group.recipeGroupId, entries);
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

import { useState } from 'react';
import type { Ingredient, PlanEntry, RecipeRole } from '../../types';
import { createOneTimeEntries } from '../../utils/mealEntries';
import { normalizeText } from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { IngredientChips, type ChoiceNote } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { SearchInput } from '../common/SearchInput';
import { RoleSelect } from '../recipes/RoleSelect';
import styles from '../recipes/RecipeForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  description: string;
  ingredients: Ingredient[];
  defaultName: string;
  getNotes: (ingredient: Ingredient) => ChoiceNote[];
  isDisabled: (ingredient: Ingredient) => boolean;
  onSave: (entries: PlanEntry[]) => void;
  onCancel: () => void;
}

/** 市販の離乳食など、料理マスタに登録せず、この食事だけに入れるメニュー */
export function OneTimeDishForm({
  description,
  ingredients,
  defaultName,
  getNotes,
  isDisabled,
  onSave,
  onCancel,
}: Props) {
  const [name, setName] = useState(defaultName);
  const [pickedRole, setPickedRole] = useState<RecipeRole>();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const role = pickedRole ?? getRecipeRole({ name });
  const isValid = name.trim().length > 0 && role !== undefined;
  const keyword = normalizeText(query);
  const selected = ingredients.filter((i) => selectedIds.has(i.id));

  return (
    <Dialog title="この回だけのメニュー" description={description} onClose={onCancel}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (isValid) onSave(createOneTimeEntries(name.trim(), role, selected.map((i) => i.id)));
        }}
      >
        <label className={ui.field}>
          メニュー名
          <input
            type="text"
            className={ui.input}
            placeholder="例: 市販の鶏と野菜の煮物"
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-autofocus
          />
        </label>
        <label className={ui.field}>
          区分
          <RoleSelect value={role} onChange={setPickedRole} />
        </label>
        <div className={ui.field}>
          入っている食材(任意)
          <SearchInput
            label="食材を検索"
            placeholder="食材名で絞り込み"
            value={query}
            onChange={setQuery}
          />
          <div className={styles.choices}>
            <IngredientChips
              ingredients={ingredients.filter((i) => normalizeText(i.name).includes(keyword))}
              selectedIds={new Set(selectedIds)}
              getNotes={getNotes}
              isDisabled={isDisabled}
              onToggle={({ id }) => {
                const next = new Set(selectedIds);
                if (!next.delete(id)) next.add(id);
                setSelectedIds(next);
              }}
            />
          </div>
        </div>
        <p className={styles.selected}>
          {selected.length > 0
            ? `選択中: ${selected.map((i) => i.name).join('、')}`
            : '選んだ食材は「はじめて」の表示とサマリーに入ります'}
        </p>
        <DialogFooter>
          <button type="button" className={ui.button} onClick={onCancel}>
            キャンセル
          </button>
          <button type="submit" className={ui.primary} disabled={!isValid}>
            入れる
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

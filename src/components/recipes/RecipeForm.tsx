import { useState } from 'react';
import type { Ingredient, Recipe, RecipeItem, RecipeRole } from '../../types';
import { normalizeText } from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { IngredientChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { RoleSelect } from './RoleSelect';
import styles from './RecipeForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  initial?: Recipe; // 指定時は編集
  defaultName?: string; // 追加時の料理名の初期値
  onSave: (name: string, items: RecipeItem[], role?: RecipeRole) => void;
  onCancel: () => void;
}

export function RecipeForm({ ingredients, initial, defaultName = '', onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initial?.items.map((item) => item.ingredientId)),
  );
  const [pickedRole, setPickedRole] = useState(initial?.role);
  const role = pickedRole ?? getRecipeRole({ name });
  const [query, setQuery] = useState('');

  // 削除済みの食材は選択肢に出ず外せないため、保存時に取り除く
  const selected = [...selectedIds].flatMap((id) => ingredients.find((i) => i.id === id) ?? []);
  const isValid = name.trim().length > 0 && selected.length > 0;
  const keyword = normalizeText(query);
  const matched = ingredients.filter((i) => normalizeText(i.name).includes(keyword));

  const toggle = ({ id }: Ingredient) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Dialog title={initial ? '料理を編集' : '料理を追加'} onClose={onCancel}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (isValid) onSave(name.trim(), selected.map((i) => ({ ingredientId: i.id })), role);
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

        <label className={ui.field}>
          区分
          <RoleSelect value={role} onChange={setPickedRole} />
        </label>

        <div className={ui.field}>
          使う食材
          <input
            type="search"
            className={ui.input}
            aria-label="食材を検索"
            placeholder="食材名で絞り込み"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // 絞り込みの確定で、料理を保存してしまわないようにする
              if (e.key === 'Enter') e.preventDefault();
            }}
          />
          <div className={styles.choices}>
            <IngredientChips ingredients={matched} selectedIds={selectedIds} onToggle={toggle} />
            {matched.length === 0 && '見つかりませんでした。「食材マスタ」から追加できます。'}
          </div>
        </div>
        <p className={styles.selected}>
          {selected.length > 0
            ? `選択中: ${selected.map((i) => i.name).join('、')}`
            : '食材をタップして選んでください'}
        </p>

        <DialogFooter>
          <button type="button" className={ui.button} onClick={onCancel}>
            キャンセル
          </button>
          <button type="submit" className={ui.primary} disabled={!isValid}>
            保存
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

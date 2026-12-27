import { useState } from 'react';
import type { Ingredient, Recipe, RecipeItem, RecipeRole } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { findIngredientByName, normalizeText } from '../../utils/recipeInsight';
import { createId } from '../../utils/id';
import { getRecipeRole } from '../../utils/weekMenu';
import { IngredientChips } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { IngredientForm } from '../ingredients/IngredientForm';
import { RoleSelect } from './RoleSelect';
import styles from './RecipeForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  initial?: Recipe; // 指定時は編集
  defaultName?: string; // 追加時の料理名の初期値
  defaultRole?: RecipeRole; // 追加時の区分の初期値
  onSave: (name: string, items: RecipeItem[], role?: RecipeRole) => void;
  onCancel: () => void;
  onDelete?: () => void; // 指定時は削除ボタンを出す
}

export function RecipeForm({
  ingredients,
  initial,
  defaultName = '',
  defaultRole,
  onSave,
  onCancel,
  onDelete,
}: Props) {
  const { addIngredient } = useAppData();
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initial?.items.map((item) => item.ingredientId)),
  );
  const [pickedRole, setPickedRole] = useState(initial?.role ?? defaultRole);
  const role = pickedRole ?? getRecipeRole({ name });
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false); // 新しい食材の登録中
  const [hasCreated, setHasCreated] = useState(false); // 一度でも食材の登録画面を開いたか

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

  const closeIngredientForm = (selectId?: string) => {
    if (selectId) {
      setSelectedIds((prev) => new Set(prev).add(selectId));
      setQuery('');
    }
    setCreating(false);
  };

  if (creating) {
    return (
      <IngredientForm
        ingredients={ingredients}
        defaultName={query.trim()}
        onSave={(values) => {
          // 料理の保存を待たずに登録する。料理と同時だと、呼び出し元がまだ新しい食材を知らず、
          // 献立から抜けたり禁止食材の判定から漏れたりする
          const ingredient = { id: createId(), ...values };
          addIngredient(ingredient);
          closeIngredientForm(ingredient.id);
        }}
        onUseExisting={(ingredient) => closeIngredientForm(ingredient.id)}
        onCancel={() => closeIngredientForm()}
      />
    );
  }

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
            // 編集や、食材の登録から戻ったときは、料理名を打つとは限らないためフォーカスを移さない
            data-autofocus={initial || hasCreated ? undefined : true}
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
            placeholder="食材名で絞り込み・新規登録"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // 絞り込みの確定で、料理を保存してしまわないようにする
              if (e.key === 'Enter') e.preventDefault();
            }}
          />
          <div className={styles.choices}>
            <IngredientChips ingredients={matched} selectedIds={selectedIds} onToggle={toggle} />
            {keyword && !findIngredientByName(ingredients, query) && (
              <button
                type="button"
                className={styles.create}
                onClick={() => {
                  setHasCreated(true);
                  setCreating(true);
                }}
              >
                <Icon name="plus" size={14} />「{query.trim()}」を新しい食材として登録
              </button>
            )}
          </div>
        </div>
        <p className={styles.selected}>
          {selected.length > 0
            ? `選択中: ${selected.map((i) => i.name).join('、')}`
            : '食材をタップして選んでください'}
        </p>

        <DialogFooter>
          {onDelete && (
            <button type="button" className={ui.danger} data-align="start" onClick={onDelete}>
              削除
            </button>
          )}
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

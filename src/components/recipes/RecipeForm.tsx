import { useState } from 'react';
import type { Ingredient, Recipe, RecipeItem, RecipeRole } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { findIngredientByName } from '../../utils/recipeInsight';
import { createId } from '../../utils/id';
import { getRecipeRole } from '../../utils/weekMenu';
import type { ChoiceNote } from '../common/ChoiceChip';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { IngredientPicker } from '../common/IngredientPicker';
import { IngredientForm } from '../ingredients/IngredientForm';
import { RoleSelect } from './RoleSelect';
import styles from './RecipeForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  initial?: Recipe; // 指定時は編集
  defaultName?: string; // 追加時の料理名の初期値
  defaultRole?: RecipeRole; // 追加時の種類の初期値
  getNotes?: (ingredient: Ingredient) => ChoiceNote[];
  onSave: (name: string, items: RecipeItem[], role?: RecipeRole) => void;
  /** 指定時は、市販品など、料理の一覧に残さずこの回だけ入れる料理も受け付ける */
  oneTime?: {
    isForbidden: (ingredient: Ingredient) => boolean;
    onSave: (name: string, role: RecipeRole, ingredientIds: string[]) => void;
  };
  onCancel: () => void;
  onDelete?: () => void; // 指定時は削除ボタンを出す
}

export function RecipeForm({
  ingredients,
  initial,
  defaultName = '',
  defaultRole,
  getNotes,
  onSave,
  oneTime,
  onCancel,
  onDelete,
}: Props) {
  const { addIngredient } = useAppData();
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(initial?.items.map((item) => item.ingredientId)),
  );
  const [pickedRole, setPickedRole] = useState(initial?.role ?? defaultRole);
  const role = pickedRole ?? getRecipeRole({ name });
  const [keep, setKeep] = useState(true); // 料理の一覧に残すか
  const [creatingName, setCreatingName] = useState<string>(); // 登録中の新しい食材の名前
  const [hasCreated, setHasCreated] = useState(false); // 一度でも食材の登録画面を開いたか

  // 削除済みの食材は選択肢に出ず外せないため、保存時に取り除く
  const selected = [...selectedIds].flatMap((id) => ingredients.find((i) => i.id === id) ?? []);
  const forbidden = keep ? [] : selected.filter((i) => oneTime?.isForbidden(i));
  // この回だけの料理は食材がわからなくてもよい。代わりに、献立の組み立てに使う種類を必ず選ぶ
  const isValid =
    name.trim().length > 0 &&
    (keep ? selected.length > 0 : role !== undefined && forbidden.length === 0);

  const closeIngredientForm = (selectId?: string) => {
    if (selectId) setSelectedIds((prev) => new Set(prev).add(selectId));
    setCreatingName(undefined);
  };

  if (creatingName !== undefined) {
    return (
      <IngredientForm
        ingredients={ingredients}
        defaultName={creatingName}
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
          if (!isValid) return;
          const ids = selected.map((i) => i.id);
          if (keep) onSave(name.trim(), ids.map((ingredientId) => ({ ingredientId })), role);
          else if (role) oneTime?.onSave(name.trim(), role, ids);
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

        {oneTime && (
          <label className={ui.checkbox}>
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
            <span>
              料理の一覧に残す
              <span className={ui.hint}>(市販品など、この回だけなら外す)</span>
            </span>
          </label>
        )}

        <label className={ui.field}>
          種類
          <RoleSelect value={role} onChange={setPickedRole} />
        </label>

        <div className={ui.field}>
          使う食材{!keep && '(わからなければ空欄)'}
          <IngredientPicker
            ingredients={ingredients}
            selectedIds={selectedIds}
            onChange={setSelectedIds}
            getNotes={getNotes}
            placeholder="食材名で絞り込み・新規追加"
            message={keep ? '食材をタップして選んでください' : '選ぶと「はじめて」の表示に入ります'}
            error={
              forbidden.length > 0
                ? `月齢が早い食材は入れられません: ${forbidden.map((i) => i.name).join('、')}`
                : undefined
            }
            renderFooter={(query) =>
              query &&
              !findIngredientByName(ingredients, query) && (
                <button
                  type="button"
                  className={ui.textButton}
                  onClick={() => {
                    setHasCreated(true);
                    setCreatingName(query);
                  }}
                >
                  <Icon name="plus" size={14} />「{query}」を新しい食材として追加
                </button>
              )
            }
          />
        </div>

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

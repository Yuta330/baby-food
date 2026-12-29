import { useState } from 'react';
import type { FoodCategory, Ingredient } from '../../types';
import { FOOD_CATEGORIES } from '../../types';
import { findIngredientByName } from '../../utils/recipeInsight';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Segmented } from '../common/Segmented';
import styles from './IngredientForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[]; // 同じ名前の食材がないかの確認に使う
  initial?: Ingredient;
  eatenInPlan?: boolean; // 今日までの献立に入っているか
  defaultName?: string; // 追加時の食材名の初期値
  onSave: (ingredient: Omit<Ingredient, 'id'>) => void;
  onUseExisting?: (ingredient: Ingredient) => void; // 同じ名前の食材を、登録せずにそのまま使う
  onCancel: () => void;
  onDelete?: () => void; // 指定時は削除ボタンを出す
}

export function IngredientForm({
  ingredients,
  initial,
  eatenInPlan = false,
  defaultName = '',
  onSave,
  onUseExisting,
  onCancel,
  onDelete,
}: Props) {
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [category, setCategory] = useState<FoodCategory | undefined>(initial?.category);
  const [tried, setTried] = useState(initial?.tried ?? false);
  const [minAgeMonths, setMinAgeMonths] = useState(initial?.minAgeMonths?.toString() ?? '');
  const [prohibited, setProhibited] = useState(initial?.prohibited ?? false);

  // 名前を変えない編集では確認しない(以前から重複している食材も、月齢などは直せるようにする)
  const duplicate =
    name.trim() === initial?.name
      ? undefined
      : findIngredientByName(
          ingredients.filter((i) => i.id !== initial?.id),
          name,
        );
  const isValid = name.trim().length > 0 && category !== undefined && !duplicate;

  return (
    <Dialog title={initial ? '食材を編集' : '食材を追加'} onClose={onCancel}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValid) return;
          onSave({
            name: name.trim(),
            category,
            tried,
            minAgeMonths: minAgeMonths ? Number(minAgeMonths) : undefined,
            prohibited: minAgeMonths ? prohibited : false,
          });
        }}
      >
        <label className={ui.field}>
          食材名
          <input
            type="text"
            className={ui.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-autofocus={initial ? undefined : true} // 編集では名前を打つとは限らない
          />
        </label>
        {duplicate && (
          <div className={styles.duplicate} role="alert">
            「{duplicate.name}」はすでに登録されています。
            {onUseExisting && (
              <button type="button" className={ui.button} onClick={() => onUseExisting(duplicate)}>
                登録済みの食材を使う
              </button>
            )}
          </div>
        )}
        <div className={ui.field}>
          食品群{!category && '(選んでください)'}
          <Segmented
            label="食品群"
            options={FOOD_CATEGORIES}
            value={category}
            onChange={setCategory}
          />
        </div>
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={tried || eatenInPlan}
            disabled={eatenInPlan}
            onChange={(e) => setTried(e.target.checked)}
          />
          <span>
            食べたことがある
            {eatenInPlan && <span className={styles.hint}>(献立に記録があります)</span>}
          </span>
        </label>
        <label className={ui.field}>
          推奨開始月齢(ヶ月)
          <input
            type="number"
            className={ui.input}
            min={0}
            max={36}
            placeholder="未設定"
            value={minAgeMonths}
            onChange={(e) => {
              setMinAgeMonths(e.target.value);
              if (!e.target.value) setProhibited(false);
            }}
          />
          {!minAgeMonths && (
            <span className={styles.hint}>空欄だと、月齢が早くても注意が出ません。</span>
          )}
        </label>
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={prohibited}
            disabled={!minAgeMonths}
            onChange={(e) => setProhibited(e.target.checked)}
          />
          その月齢までは禁止(記録も不可)
        </label>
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

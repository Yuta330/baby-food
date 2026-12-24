import { useState } from 'react';
import type { FoodCategory, Ingredient } from '../../types';
import { FOOD_CATEGORIES } from '../../types';
import { Dialog, DialogFooter } from '../common/Dialog';
import { GramsStepper } from '../common/GramsStepper';
import { Segmented } from '../common/Segmented';
import styles from './IngredientForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  initial?: Ingredient;
  onSave: (
    name: string,
    category: FoodCategory,
    firstTriedDate?: string,
    minAgeMonths?: number,
    prohibited?: boolean,
    defaultGrams?: number,
  ) => void;
  onCancel: () => void;
}

export function IngredientForm({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<FoodCategory>(initial?.category ?? '赤');
  const [firstTriedDate, setFirstTriedDate] = useState(initial?.firstTriedDate ?? '');
  const [minAgeMonths, setMinAgeMonths] = useState(initial?.minAgeMonths?.toString() ?? '');
  const [prohibited, setProhibited] = useState(initial?.prohibited ?? false);
  const [defaultGrams, setDefaultGrams] = useState<number | undefined>(initial?.defaultGrams);

  const isValid = name.trim().length > 0;

  return (
    <Dialog title={initial ? '食材を編集' : '食材を追加'} onClose={onCancel}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValid) return;
          onSave(
            name.trim(),
            category,
            firstTriedDate || undefined,
            minAgeMonths ? Number(minAgeMonths) : undefined,
            minAgeMonths ? prohibited : false,
            defaultGrams,
          );
        }}
      >
        <label className={ui.field}>
          食材名
          <input
            type="text"
            className={ui.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-autofocus
          />
        </label>
        <div className={ui.field}>
          食品群
          <Segmented
            label="食品群"
            options={FOOD_CATEGORIES}
            value={category}
            onChange={setCategory}
          />
        </div>
        <label className={ui.field}>
          初めて食べた日
          <input
            type="date"
            className={ui.input}
            value={firstTriedDate}
            onChange={(e) => setFirstTriedDate(e.target.value)}
          />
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
        <div className={styles.gramsField}>
          既定のグラム数
          <GramsStepper label="既定のグラム数" value={defaultGrams} onChange={setDefaultGrams} />
        </div>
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

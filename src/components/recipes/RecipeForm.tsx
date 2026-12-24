import { useState } from 'react';
import type { Ingredient, Recipe, RecipeItem } from '../../types';
import { FOOD_CATEGORIES, FOOD_CATEGORY_LABEL } from '../../types';
import { createId } from '../../utils/id';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import styles from './RecipeForm.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  initial?: Recipe; // 指定時は編集
  defaultName?: string; // 追加時の料理名の初期値
  onSave: (name: string, items: RecipeItem[]) => void;
  onCancel: () => void;
}

interface Row {
  key: string;
  ingredientId: string;
  grams: string;
}

function toRows(items?: RecipeItem[]): Row[] {
  if (!items || items.length === 0) return [{ key: createId(), ingredientId: '', grams: '' }];
  return items.map((item) => ({
    key: createId(),
    ingredientId: item.ingredientId,
    grams: String(item.grams),
  }));
}

export function RecipeForm({ ingredients, initial, defaultName = '', onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial?.items));

  const updateRow = (key: string, update: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...update } : r)));

  // 食材を選んだときにグラム数が空なら、食材の既定グラム数を入れて入力の手間を減らす
  const selectIngredient = (row: Row, ingredientId: string) => {
    const defaultGrams = ingredients.find((i) => i.id === ingredientId)?.defaultGrams;
    updateRow(row.key, { ingredientId, grams: row.grams || String(defaultGrams ?? '') });
  };

  const removeRow = (key: string) =>
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== key)));

  const validItems: RecipeItem[] = rows
    .filter((r) => r.ingredientId !== '' && Number(r.grams) > 0)
    .map((r) => ({ ingredientId: r.ingredientId, grams: Number(r.grams) }));

  const isValid = name.trim().length > 0 && validItems.length > 0;

  return (
    <Dialog title={initial ? '料理を編集' : '料理を追加'} onClose={onCancel}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (isValid) onSave(name.trim(), validItems);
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

        <div className={ui.field}>
          食材とグラム数
          {rows.map((row) => (
            <div key={row.key} className={styles.row}>
              <select
                className={ui.input}
                aria-label="食材"
                value={row.ingredientId}
                onChange={(e) => selectIngredient(row, e.target.value)}
              >
                <option value="">食材を選択</option>
                {FOOD_CATEGORIES.map((category) => {
                  const options = ingredients.filter((i) => i.category === category);
                  if (options.length === 0) return null;
                  return (
                    <optgroup key={category} label={FOOD_CATEGORY_LABEL[category]}>
                      {options.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              <input
                type="number"
                className={`${ui.input} ${styles.grams}`}
                min={0}
                aria-label="グラム数"
                placeholder="g"
                value={row.grams}
                onChange={(e) => updateRow(row.key, { grams: e.target.value })}
              />
              <button
                type="button"
                className={`${ui.iconButton} ${ui.ghost}`}
                disabled={rows.length <= 1}
                onClick={() => removeRow(row.key)}
                aria-label="この食材を外す"
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          className={`${ui.button} ${styles.addRow}`}
          onClick={() =>
            setRows((prev) => [...prev, { key: createId(), ingredientId: '', grams: '' }])
          }
        >
          <Icon name="plus" size={14} />
          食材を追加
        </button>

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

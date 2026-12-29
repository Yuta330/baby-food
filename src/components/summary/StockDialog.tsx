import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { Dialog, DialogFooter } from '../common/Dialog';
import { Icon } from '../common/Icon';
import { useToast } from '../common/Toast';
import styles from './StockDialog.module.css';
import ui from '../common/ui.module.css';

const MAX_COUNT = 99;

export interface StockRow {
  recipeId: string;
  name: string;
  left: number; // 今の残り
  base: number; // 作った数を足す前の食数
  initial: number; // 作った数の初期値
}

interface Props {
  mode: 'add' | 'fix'; // 作った数を残りに足すか、残りを今の数に直すか
  rows: StockRow[];
  today: string;
  onClose: () => void;
}

export function StockDialog({ mode, rows, today, onClose }: Props) {
  const { setRecipeStocks } = useAppData();
  const toast = useToast();
  const isAdd = mode === 'add';
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(
    () => new Map(rows.map((row) => [row.recipeId, isAdd ? row.initial : row.left])),
  );
  const change = (id: string, count: number) =>
    setCounts(new Map(counts).set(id, Math.min(MAX_COUNT, Math.max(0, count))));

  const save = () => {
    const changed = rows
      .map((row) => ({ ...row, count: counts.get(row.recipeId)! }))
      .filter(({ count, left }) => count !== (isAdd ? 0 : left));
    if (changed.length > 0) {
      setRecipeStocks(
        new Map(
          changed.map(({ recipeId, base, count }) => [recipeId, isAdd ? base + count : count]),
        ),
        today,
      );
      toast(isAdd ? '作った数を記録しました' : '残り数を直しました');
    }
    onClose();
  };

  return (
    <Dialog
      title={isAdd ? '作った数を記録' : '残り数を直す'}
      description={
        isAdd
          ? '記録すると、献立どおりに毎日減っていきます。冷凍しない料理は0のままにしてください。'
          : '今日の献立の分は、明日になると減ります。今日の分を食べた後なら、その分を足して入れてください。'
      }
      keepOnBackdrop
      onClose={onClose}
    >
      <ul className={styles.list}>
        {rows.map(({ recipeId, name, left }) => {
          const count = counts.get(recipeId)!;
          return (
            <li key={recipeId} className={styles.row}>
              <span className={styles.name}>
                {name}
                {isAdd && left > 0 && <span className={styles.left}>いまの残り {left}食</span>}
              </span>
              {!isAdd && (
                <button
                  type="button"
                  className={`${ui.button} ${ui.ghost}`}
                  aria-label={`${name}を0にする`}
                  disabled={count === 0}
                  onClick={() => change(recipeId, 0)}
                >
                  0にする
                </button>
              )}
              <div className={styles.stepper} role="group" aria-label={name}>
                <button
                  type="button"
                  className={ui.iconButton}
                  aria-label="減らす"
                  disabled={count === 0}
                  onClick={() => change(recipeId, count - 1)}
                >
                  <Icon name="minus" />
                </button>
                <output className={styles.count}>{count}</output>
                <button
                  type="button"
                  className={ui.iconButton}
                  aria-label="増やす"
                  disabled={count === MAX_COUNT}
                  onClick={() => change(recipeId, count + 1)}
                >
                  <Icon name="plus" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <DialogFooter>
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button type="button" className={ui.primary} onClick={save}>
          {isAdd ? '記録' : '保存'}
        </button>
      </DialogFooter>
    </Dialog>
  );
}

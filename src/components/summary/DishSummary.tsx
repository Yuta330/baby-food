import { useState } from 'react';
import type { Recipe, WeekPlan } from '../../types';
import { MEAL_ROLES, OTHER_ROLE } from '../../types';
import {
  getRemainingStocks,
  getShortage,
  getStocksBeforeCooking,
  getWeekServings,
  getWeekStocks,
} from '../../utils/stock';
import type { DishSummaryRow } from '../../utils/summary';
import { ROLE_SHORT } from '../common/roleShort';
import { StockDialog, type StockRow } from './StockDialog';
import styles from './SummaryTable.module.css';
import ui from '../common/ui.module.css';

const NOT_FROZEN_ROLE = '果物・ヨーグルト'; // まとめて作らないので、作った数の初期値を0にする

interface Props {
  rows: DishSummaryRow[];
  recipes: Recipe[];
  weekPlans: WeekPlan[];
  weekStartDate: string;
  today: string;
}

/** その週に作る料理と、それぞれ何食分いるか。作った数と残り数もここで扱う */
export function DishSummary({ rows, recipes, weekPlans, weekStartDate, today }: Props) {
  const [dialog, setDialog] = useState<'add' | 'fix' | null>(null);
  const remaining = getRemainingStocks(recipes, weekPlans, today);
  const stocks = getWeekStocks(recipes, weekPlans, weekStartDate, today);
  const bases = getStocksBeforeCooking(recipes, weekPlans, weekStartDate, today);
  const servings = getWeekServings(weekPlans, weekStartDate, today);

  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const addRows: StockRow[] = rows
    .filter((row) => recipeMap.has(row.key) && servings.has(row.key))
    .map(({ key, name, role }) => ({
      recipeId: key,
      name,
      left: remaining.get(key) ?? 0,
      base: bases.get(key)!,
      initial:
        role === NOT_FROZEN_ROLE
          ? 0
          : Math.max(0, servings.get(key)! - (stocks.get(key)?.left ?? 0)),
    }));
  const fixRows: StockRow[] = recipes
    .filter((r) => remaining.get(r.id) || (r.stock && servings.has(r.id)))
    .map((r) => ({
      recipeId: r.id,
      name: r.name,
      left: remaining.get(r.id)!,
      base: 0,
      initial: 0,
    }));

  if (rows.length === 0 && fixRows.length === 0) return null;

  const renderStock = (key: string) => {
    const stock = stocks.get(key);
    const shortage = getShortage(stock, servings.get(key) ?? 0);
    if (shortage > 0) {
      return (
        <span className={styles.short}>
          残り{stock!.left}食・あと{shortage}食分足りません
        </span>
      );
    }
    return stock && stock.left > 0 && <span className={styles.left}>残り{stock.left}食</span>;
  };

  return (
    <section className={`${ui.card} ${styles.dishes}`}>
      <h2 className={styles.dishesTitle}>作る料理</h2>
      {[...MEAL_ROLES, OTHER_ROLE].map((role) => {
        const items = rows.filter((row) => row.role === role);
        if (items.length === 0) return null;
        return (
          <div key={role} className={styles.role}>
            <h3 className={styles.roleName}>{ROLE_SHORT[role]}</h3>
            <ul className={styles.dishList}>
              {items.map((row) => (
                <li key={row.key} className={styles.dish}>
                  <span className={styles.name}>
                    {row.name}
                    {renderStock(row.key)}
                  </span>
                  <span className={styles.count}>
                    {row.count}
                    <span className={styles.unit}>食分</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {(addRows.length > 0 || fixRows.length > 0) && (
        <div className={styles.stockActions}>
          {addRows.length > 0 && (
            <button type="button" className={ui.button} onClick={() => setDialog('add')}>
              作った数を記録
            </button>
          )}
          {fixRows.length > 0 && (
            <button type="button" className={ui.button} onClick={() => setDialog('fix')}>
              残り数を直す
            </button>
          )}
        </div>
      )}
      {dialog && (
        <StockDialog
          mode={dialog}
          rows={dialog === 'add' ? addRows : fixRows}
          today={today}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}

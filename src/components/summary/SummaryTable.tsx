import { FOOD_CATEGORIES } from '../../types';
import type { SummaryRow } from '../../utils/summary';
import { CategorySection } from '../common/CategorySection';
import styles from './SummaryTable.module.css';
import ui from '../common/ui.module.css';

interface Props {
  rows: SummaryRow[];
}

export function SummaryTable({ rows }: Props) {
  if (rows.length === 0) {
    return <p className={`${ui.card} ${ui.empty}`}>この週の食材はまだ登録されていません。</p>;
  }

  return (
    <div className={ui.columns}>
      {FOOD_CATEGORIES.map((category) => {
        const items = rows.filter((r) => r.category === category);
        if (items.length === 0) return null;
        return (
          <CategorySection key={category} category={category}>
            <ul>
              {items.map((row) => (
                <li key={row.ingredientId} className={styles.item}>
                  <span className={styles.name}>{row.name}</span>
                  {row.isFirstThisWeek && <span className={ui.badgeFirst}>はじめて</span>}
                  <span className={styles.grams}>
                    {row.grams}
                    <span className={styles.unit}>g</span>
                  </span>
                </li>
              ))}
            </ul>
          </CategorySection>
        );
      })}
    </div>
  );
}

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
                  <span className={styles.name}>
                    {row.name}
                    {row.isFirstThisWeek && <span className={ui.badgeFirst}>はじめて</span>}
                  </span>
                  <span className={styles.count}>
                    {row.count}
                    <span className={styles.unit}>食分</span>
                  </span>
                  <span className={styles.uses}>{row.uses.join('、')}</span>
                </li>
              ))}
            </ul>
          </CategorySection>
        );
      })}
    </div>
  );
}

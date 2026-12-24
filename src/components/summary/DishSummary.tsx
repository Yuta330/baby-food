import { getDayLabel } from '../../utils/date';
import type { DishSummaryRow } from '../../utils/summary';
import styles from './SummaryTable.module.css';
import ui from '../common/ui.module.css';

interface Props {
  rows: DishSummaryRow[];
  weekStartDate: string;
}

/** その週の献立に入っている料理と回数 */
export function DishSummary({ rows, weekStartDate }: Props) {
  return (
    <section className={`${ui.card} ${styles.dishes}`}>
      <h2 className={styles.dishesTitle}>料理</h2>
      <ul className={styles.dishList}>
        {rows.map((row) => (
          <li key={row.key} className={styles.item}>
            <span className={styles.name}>{row.name}</span>
            <span className={styles.days}>
              {row.dates.map((date) => getDayLabel(date, weekStartDate)).join('・')}
            </span>
            <span className={styles.count}>
              {row.count}
              <span className={styles.unit}>回</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

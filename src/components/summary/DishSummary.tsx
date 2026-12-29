import { MEAL_ROLES, OTHER_ROLE } from '../../types';
import type { DishSummaryRow } from '../../utils/summary';
import { ROLE_SHORT } from '../common/roleShort';
import styles from './SummaryTable.module.css';
import ui from '../common/ui.module.css';

/** その週に作る料理と、それぞれ何食分いるか */
export function DishSummary({ rows }: { rows: DishSummaryRow[] }) {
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
                  <span className={styles.name}>{row.name}</span>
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
    </section>
  );
}

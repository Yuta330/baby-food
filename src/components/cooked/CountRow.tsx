import { Icon } from '../common/Icon';
import styles from './Cooked.module.css';
import ui from '../common/ui.module.css';

const MAX_COUNT = 99;

interface Props {
  name: string;
  details?: string[];
  countLabel?: string; // 食数の上に添える言葉
  count: number;
  onChange: (count: number) => void;
  clearable?: boolean;
}

/** 料理1つの食数を増減する行 */
export function CountRow({ name, details = [], countLabel, count, onChange, clearable }: Props) {
  return (
    <li className={styles.row}>
      <span className={styles.name}>{name}</span>
      {clearable && count > 0 && (
        <button
          type="button"
          className={`${ui.button} ${ui.ghost} ${styles.clear}`}
          aria-label={`${name}を0にする`}
          onClick={() => onChange(0)}
        >
          0にする
        </button>
      )}
      <div className={styles.stepper} role="group" aria-label={`${name}の食数`}>
        <button
          type="button"
          className={ui.iconButton}
          aria-label="減らす"
          disabled={count === 0}
          onClick={() => onChange(count - 1)}
        >
          <Icon name="minus" />
        </button>
        <output className={styles.count}>
          {countLabel && <span className={styles.countLabel}>{countLabel}</span>}
          {count}
        </output>
        <button
          type="button"
          className={ui.iconButton}
          aria-label="増やす"
          disabled={count === MAX_COUNT}
          onClick={() => onChange(count + 1)}
        >
          <Icon name="plus" />
        </button>
      </div>
      {details.length > 0 && (
        <span className={styles.details}>
          {details.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
        </span>
      )}
    </li>
  );
}

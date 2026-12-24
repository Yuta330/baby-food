import { addDays, formatWeekRange } from '../../utils/date';
import { Icon } from '../common/Icon';
import styles from './WeekSelector.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  onChange: (weekStartDate: string) => void;
  todayWeekStart: string;
  onCopyPreviousWeek?: () => void;
  canCopyPreviousWeek?: boolean;
}

export function WeekSelector({
  weekStartDate,
  onChange,
  todayWeekStart,
  onCopyPreviousWeek,
  canCopyPreviousWeek,
}: Props) {
  return (
    <div className={styles.selector}>
      <h1 className={styles.range}>{formatWeekRange(weekStartDate)}</h1>
      <div className={styles.nav}>
        <button
          type="button"
          className={ui.iconButton}
          aria-label="前の週"
          onClick={() => onChange(addDays(weekStartDate, -7))}
        >
          <Icon name="chevronLeft" />
        </button>
        <button
          type="button"
          className={ui.button}
          disabled={weekStartDate === todayWeekStart}
          onClick={() => onChange(todayWeekStart)}
        >
          今週
        </button>
        <button
          type="button"
          className={ui.iconButton}
          aria-label="次の週"
          onClick={() => onChange(addDays(weekStartDate, 7))}
        >
          <Icon name="chevronRight" />
        </button>
      </div>
      {onCopyPreviousWeek && (
        <button
          type="button"
          className={`${ui.button} ${styles.copy}`}
          disabled={!canCopyPreviousWeek}
          onClick={onCopyPreviousWeek}
        >
          <Icon name="copy" size={15} />
          先週の内容をコピー
        </button>
      )}
    </div>
  );
}

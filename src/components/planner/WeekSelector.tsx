import { addDays, formatWeekRange } from '../../utils/date';
import { Icon } from '../common/Icon';
import styles from './WeekSelector.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  onChange: (weekStartDate: string) => void;
  todayWeekStart: string;
  onArrange?: () => void;
  arrangeDisabled?: boolean;
  hasMenu?: boolean; // その週に献立が入っているか
}

export function WeekSelector({
  weekStartDate,
  onChange,
  todayWeekStart,
  onArrange,
  arrangeDisabled,
  hasMenu,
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
      {onArrange && (
        <button
          type="button"
          className={`${ui.primary} ${styles.arrange}`}
          disabled={arrangeDisabled}
          onClick={onArrange}
        >
          <Icon name="calendar" size={15} />
          {hasMenu ? '1週間の献立を直す' : '1週間の献立を組む'}
        </button>
      )}
    </div>
  );
}

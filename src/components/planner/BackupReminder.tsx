import { useAppData } from '../../context/AppDataContext';
import { BACKUP_SNOOZE_DAYS, isBackupDue } from '../../utils/backup';
import { addDays, formatMonthDay } from '../../utils/date';
import { useBackupDownload } from '../layout/useBackupDownload';
import styles from './BackupReminder.module.css';
import ui from '../common/ui.module.css';

/** しばらくバックアップを保存していないときの知らせ */
export function BackupReminder({ today }: { today: string }) {
  const { data, snoozeBackup } = useAppData();
  const download = useBackupDownload();
  if (!isBackupDue(data, today)) return null;

  const { lastBackupDate } = data.settings;
  return (
    <section className={styles.reminder} aria-label="バックアップのお知らせ">
      <p className={styles.text}>
        {lastBackupDate
          ? `前回のバックアップ: ${formatMonthDay(lastBackupDate)}`
          : 'バックアップが未保存です'}
      </p>
      <button
        type="button"
        className={`${ui.button} ${ui.ghost}`}
        onClick={() => snoozeBackup(addDays(today, BACKUP_SNOOZE_DAYS))}
      >
        あとで
      </button>
      <button type="button" className={ui.button} onClick={download}>
        保存
      </button>
    </section>
  );
}

import styles from './FirstTimeNote.module.css';
import ui from '../common/ui.module.css';

/** この週にはじめて食べる食材の一覧。プランナーの「初」印の凡例も兼ねる */
export function FirstTimeNote({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <div className={styles.note}>
      <span className={ui.badgeFirst} aria-hidden="true">
        初
      </span>
      <p>
        この週にはじめて食べる食材:{' '}
        {names.map((name) => (
          <span key={name} className={styles.name}>
            {name}
          </span>
        ))}
      </p>
    </div>
  );
}

import type { Tab } from '../../App';
import { useAppData } from '../../context/AppDataContext';
import { getAgeInMonths } from '../../utils/date';
import { Icon, type IconName } from '../common/Icon';
import styles from './NavBar.module.css';

const TABS: { key: Tab; label: string; shortLabel: string; icon: IconName }[] = [
  { key: 'planner', label: '週間プランナー', shortLabel: 'プランナー', icon: 'calendar' },
  { key: 'ingredients', label: '食材マスタ', shortLabel: '食材', icon: 'carrot' },
  { key: 'recipes', label: '料理マスタ', shortLabel: '料理', icon: 'bowl' },
  { key: 'summary', label: '週間サマリー', shortLabel: 'サマリー', icon: 'list' },
  { key: 'settings', label: '設定', shortLabel: '設定', icon: 'sliders' },
];

interface Props {
  current: Tab;
  onChange: (tab: Tab) => void;
  today: string;
}

/** PC幅では上部のヘッダー、スマホ幅では下部のタブだけを表示する(切り替えはCSSのみ) */
export function NavBar({ current, onChange, today }: Props) {
  const { data } = useAppData();
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, today);

  return (
    <>
      <header className={styles.header}>
        <div className={styles.inner}>
          <span className={styles.title}>離乳食プランナー</span>
          <nav className={styles.tabs} aria-label="メイン">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={styles.tab}
                aria-current={tab.key === current ? 'page' : undefined}
                onClick={() => onChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          {ageMonths !== null && <span className={styles.age}>生後{ageMonths}ヶ月</span>}
        </div>
      </header>
      <nav className={styles.bottomBar} aria-label="メイン">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={styles.bottomTab}
            aria-current={tab.key === current ? 'page' : undefined}
            onClick={() => onChange(tab.key)}
          >
            <Icon name={tab.icon} size={20} />
            {tab.shortLabel}
          </button>
        ))}
      </nav>
    </>
  );
}

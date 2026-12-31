import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { getAgeInMonths } from '../../utils/date';
import { THEMES, getTheme, setTheme, type Theme } from '../../utils/theme';
import { Segmented } from '../common/Segmented';
import { BackupControls } from '../layout/BackupControls';
import styles from './SettingsPage.module.css';
import ui from '../common/ui.module.css';

export function SettingsPage({ today }: { today: string }) {
  const { data, setBabyBirthday, setMealCountSchedule } = useAppData();
  const [theme, setThemeState] = useState(getTheme);
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, today);
  const schedule = data.settings.mealCountSchedule ?? {};
  const scheduleInvalid =
    !!schedule.thirdMealStartDate &&
    !!schedule.secondMealStartDate &&
    schedule.thirdMealStartDate < schedule.secondMealStartDate;

  return (
    <main className={ui.page}>
      <div className={styles.content}>
        <h1 className={ui.pageTitle}>設定</h1>

        <section className={`${ui.card} ${styles.section}`}>
          <div>
            <h2 className={styles.title}>赤ちゃん</h2>
            <p className={styles.hint}>
              誕生日を設定すると、月齢に応じた推奨・非推奨・禁止の目安が食材に表示されます。
            </p>
          </div>
          <label className={ui.field}>
            誕生日{ageMonths !== null && `(生後${ageMonths}ヶ月)`}
            <input
              type="date"
              className={ui.input}
              value={data.settings.babyBirthday ?? ''}
              onChange={(e) => setBabyBirthday(e.target.value || undefined)}
            />
          </label>
        </section>

        <section className={`${ui.card} ${styles.section}`}>
          <div>
            <h2 className={styles.title}>1日の食事の回数</h2>
            <p className={styles.hint}>開始日以降は、その回数の食事欄が自動で表示されます。</p>
          </div>
          <div className={styles.dates}>
            <label className={ui.field}>
              2食目の開始日
              <input
                type="date"
                className={ui.input}
                value={schedule.secondMealStartDate ?? ''}
                onChange={(e) =>
                  setMealCountSchedule({
                    ...schedule,
                    secondMealStartDate: e.target.value || undefined,
                  })
                }
              />
            </label>
            <label className={ui.field}>
              3食目の開始日
              <input
                type="date"
                className={ui.input}
                value={schedule.thirdMealStartDate ?? ''}
                onChange={(e) =>
                  setMealCountSchedule({
                    ...schedule,
                    thirdMealStartDate: e.target.value || undefined,
                  })
                }
              />
            </label>
          </div>
          {scheduleInvalid && (
            <p className={styles.warning} role="alert">
              3食目の開始日は、2食目の開始日以降にしてください。
            </p>
          )}
        </section>

        <section className={`${ui.card} ${styles.section}`}>
          <div>
            <h2 className={styles.title}>画面の明るさ</h2>
            <p className={styles.hint}>「自動」では、端末の設定に合わせて切り替わります。</p>
          </div>
          <Segmented<Theme>
            label="画面の明るさ"
            options={THEMES}
            value={theme}
            onChange={(next) => {
              setTheme(next);
              setThemeState(next);
            }}
          />
        </section>

        <section className={`${ui.card} ${styles.section}`}>
          <div>
            <h2 className={styles.title}>バックアップ</h2>
            <p className={styles.hint}>
              データはこのブラウザにだけ保存されています。復元すると、いまのデータは上書きされます。
            </p>
          </div>
          <BackupControls />
        </section>
      </div>
    </main>
  );
}

import { useState } from 'react';
import { FOOD_CATEGORIES } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { getDayLabel, getWeekDates, isDateInWeek, isToday } from '../../utils/date';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import { formatWeekMenu } from '../../utils/menuText';
import { useShareText } from '../common/useShareText';
import { BackupReminder } from './BackupReminder';
import { DayCard } from './DayCard';
import { FirstTimeNote } from './FirstTimeNote';
import { WeekMenuDialog } from './WeekMenuDialog';
import { WeekSelector } from './WeekSelector';
import styles from './PlannerGrid.module.css';

interface Props {
  weekStartDate: string;
  onWeekChange: (weekStartDate: string) => void;
  today: string;
  todayWeekStart: string;
  startArranging?: boolean; // 1週間の献立を組む画面を開いた状態で始める
}

export function WeekPlannerPage({
  weekStartDate,
  onWeekChange,
  today,
  todayWeekStart,
  startArranging = false,
}: Props) {
  const { data, getWeekPlan } = useAppData();
  const shareText = useShareText();
  const [pickedDate, setPickedDate] = useState(today);
  const [arranging, setArranging] = useState(startArranging);
  const weekPlan = getWeekPlan(weekStartDate);
  const dates = getWeekDates(weekStartDate);
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const ingredientMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const hasMenu = weekPlan?.days.some((d) => d.meals.some((m) => m.entries.length > 0)) ?? false;
  const firstNames = FOOD_CATEGORIES.flatMap((category) =>
    data.ingredients.filter(
      (i) => i.category === category && isDateInWeek(effectiveDates.get(i.id), weekStartDate),
    ),
  ).map((i) => i.name);

  // スマホ幅で表示する日。別の週に移ったら、今日(なければ月曜日)を選ぶ
  const selectedDate =
    [pickedDate, today].find((d) => isDateInWeek(d, weekStartDate)) ?? weekStartDate;

  return (
    <main className={styles.page}>
      <WeekSelector
        weekStartDate={weekStartDate}
        onChange={onWeekChange}
        todayWeekStart={todayWeekStart}
        onArrange={() => setArranging(true)}
        arrangeDisabled={weekStartDate < todayWeekStart} // 終わった週には変えられる日がない
        hasMenu={hasMenu}
        onShare={() =>
          shareText(
            formatWeekMenu(weekPlan, new Map(data.recipes.map((r) => [r.id, r])), ingredientMap),
          )
        }
      />
      <BackupReminder today={today} />
      <FirstTimeNote names={firstNames} />

      <div className={styles.dayStrip} role="group" aria-label="表示する日">
        {dates.map((date) => (
          <button
            key={date}
            type="button"
            className={`${styles.stripButton} ${isToday(date, today) ? styles.today : ''}`}
            aria-pressed={date === selectedDate}
            onClick={() => setPickedDate(date)}
          >
            {getDayLabel(date, weekStartDate)}
            <span className={styles.stripNumber}>{Number(date.slice(8))}</span>
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        {dates.map((date) => (
          <DayCard
            key={date}
            weekStartDate={weekStartDate}
            date={date}
            today={today}
            selected={date === selectedDate}
            weekPlan={weekPlan}
            ingredientMap={ingredientMap}
            recipes={data.recipes}
            effectiveDates={effectiveDates}
            mealCountSchedule={data.settings.mealCountSchedule}
            babyBirthday={data.settings.babyBirthday}
          />
        ))}
      </div>
      {arranging && (
        <WeekMenuDialog
          weekStartDate={weekStartDate}
          today={today}
          ingredientMap={ingredientMap}
          effectiveDates={effectiveDates}
          onClose={() => setArranging(false)}
        />
      )}
    </main>
  );
}

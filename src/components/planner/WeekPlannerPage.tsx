import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { getCookedStatus } from '../../utils/cooked';
import { addDays, getDayLabel, getWeekDates, isDateInWeek, isToday } from '../../utils/date';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import { summarizeWeek } from '../../utils/summary';
import { CookedBar } from '../cooked/CookedBar';
import { CookedDialog } from '../cooked/CookedDialog';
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
}

export function WeekPlannerPage({ weekStartDate, onWeekChange, today, todayWeekStart }: Props) {
  const { data, getWeekPlan } = useAppData();
  const [pickedDate, setPickedDate] = useState(today);
  const [arranging, setArranging] = useState(false);
  const [cookedOpen, setCookedOpen] = useState(false);
  const weekPlan = getWeekPlan(weekStartDate);
  const dates = getWeekDates(weekStartDate);
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const ingredientMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const hasMenu = weekPlan?.days.some((d) => d.meals.some((m) => m.entries.length > 0));
  const firstNames = summarizeWeek(
    weekStartDate,
    weekPlan,
    data.ingredients,
    data.recipes,
    effectiveDates,
  )
    .filter((row) => row.isFirstThisWeek)
    .map((row) => row.name);

  // 作った料理を割り当てる週。終わった週や、日曜に今週を見ているときは次に来る週にする
  const assignWeek =
    addDays(weekStartDate, 6) > today ? weekStartDate : addDays(todayWeekStart, addDays(todayWeekStart, 6) > today ? 0 : 7);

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
        hasMenu={hasMenu}
      />
      <CookedBar
        recipes={data.recipes}
        status={getCookedStatus(data.cookedDishes, data.weekPlans, today)}
        onOpen={() => setCookedOpen(true)}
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
          />
        ))}
      </div>
      {cookedOpen && (
        <CookedDialog
          today={today}
          assignWeek={assignWeek}
          effectiveDates={effectiveDates}
          onAssign={() => {
            setCookedOpen(false);
            onWeekChange(assignWeek);
            setArranging(true);
          }}
          onClose={() => setCookedOpen(false)}
        />
      )}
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

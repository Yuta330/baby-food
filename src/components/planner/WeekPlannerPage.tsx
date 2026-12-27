import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { addDays, getDayLabel, getWeekDates, isDateInWeek, isToday } from '../../utils/date';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import { weekPlanHasAnyEntry } from '../../utils/copyWeek';
import { summarizeWeek } from '../../utils/summary';
import { useToast } from '../common/Toast';
import { DayCard } from './DayCard';
import { FirstTimeNote } from './FirstTimeNote';
import { WeekMenuDialog } from './WeekMenuDialog';
import { WeekSelector } from './WeekSelector';
import styles from './PlannerGrid.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string;
  onWeekChange: (weekStartDate: string) => void;
  today: string;
  todayWeekStart: string;
}

export function WeekPlannerPage({ weekStartDate, onWeekChange, today, todayWeekStart }: Props) {
  const { data, getWeekPlan, copyWeek } = useAppData();
  const toast = useToast();
  const [pickedDate, setPickedDate] = useState(today);
  const [arranging, setArranging] = useState(false);
  const weekPlan = getWeekPlan(weekStartDate);
  const dates = getWeekDates(weekStartDate);
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const ingredientMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const previousWeekStartDate = addDays(weekStartDate, -7);
  const canCopyPreviousWeek = weekPlanHasAnyEntry(getWeekPlan(previousWeekStartDate));
  const firstNames = summarizeWeek(weekStartDate, weekPlan, data.ingredients, effectiveDates)
    .filter((row) => row.isFirstThisWeek)
    .map((row) => row.name);

  // スマホ幅で表示する日。別の週に移ったら、今日(なければ月曜日)を選ぶ
  const selectedDate =
    [pickedDate, today].find((d) => isDateInWeek(d, weekStartDate)) ?? weekStartDate;

  return (
    <main className={ui.page}>
      <WeekSelector
        weekStartDate={weekStartDate}
        onChange={onWeekChange}
        todayWeekStart={todayWeekStart}
        onArrange={() => setArranging(true)}
        onCopyPreviousWeek={() => {
          copyWeek(previousWeekStartDate, weekStartDate);
          toast('空いている日に先週の内容をコピーしました');
        }}
        canCopyPreviousWeek={canCopyPreviousWeek}
      />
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
            skippedMeals={data.settings.skippedMeals}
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

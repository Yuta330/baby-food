import { useAppData } from '../../context/AppDataContext';
import { summarizeWeek, summarizeWeekDishes } from '../../utils/summary';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import { WeekSelector } from '../planner/WeekSelector';
import { DishSummary } from './DishSummary';
import { SummaryTable } from './SummaryTable';
import styles from './SummaryTable.module.css';

interface Props {
  weekStartDate: string;
  onWeekChange: (weekStartDate: string) => void;
  today: string;
  todayWeekStart: string;
}

export function WeekSummaryPage({ weekStartDate, onWeekChange, today, todayWeekStart }: Props) {
  const { data, getWeekPlan } = useAppData();
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const weekPlan = getWeekPlan(weekStartDate);
  const dishes = summarizeWeekDishes(weekPlan, data.recipes);
  const rows = summarizeWeek(
    weekStartDate,
    weekPlan,
    data.ingredients,
    data.recipes,
    effectiveDates,
  );

  return (
    <main className={styles.page}>
      <WeekSelector
        weekStartDate={weekStartDate}
        onChange={onWeekChange}
        todayWeekStart={todayWeekStart}
      />
      <DishSummary
        rows={dishes}
        recipes={data.recipes}
        weekPlans={data.weekPlans}
        weekStartDate={weekStartDate}
        today={today}
      />
      <SummaryTable rows={rows} />
    </main>
  );
}

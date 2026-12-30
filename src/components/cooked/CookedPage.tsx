import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { getCookedStatus, isInStock } from '../../utils/cooked';
import { addDays, formatMonthDay, formatWeekRange } from '../../utils/date';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import { getDishOrder, getRecipeRole } from '../../utils/weekMenu';
import { CookedForm } from './CookedForm';
import { CountRow } from './CountRow';
import styles from './Cooked.module.css';
import ui from '../common/ui.module.css';

interface Props {
  weekStartDate: string; // プランナーで表示中の週
  today: string;
  todayWeekStart: string;
  onAssign: (weekStartDate: string) => void;
}

/** 作った料理の登録と、手元にある食数・あと献立に入れられる食数の確認と修正 */
export function CookedPage({ weekStartDate, today, todayWeekStart, onAssign }: Props) {
  const { data, setCookedLeft } = useAppData();
  const [adding, setAdding] = useState(false);
  const status = getCookedStatus(data.cookedDishes, data.weekPlans, today);
  const leftIds = data.recipes.filter((r) => status.get(r.id)?.left).map((r) => r.id);
  // 0にした料理も、画面を移るまでは残して戻せるようにする
  const [touchedIds, setTouchedIds] = useState<ReadonlySet<string>>(new Set());
  const rows = data.recipes
    .filter((r) => isInStock(status.get(r.id)) || touchedIds.has(r.id))
    .sort((a, b) => getDishOrder(true, getRecipeRole(a)) - getDishOrder(true, getRecipeRole(b)));

  // 終わった週や、日曜に今週を表示しているときは、次に来る週へ割り当てる
  const assignWeek =
    [weekStartDate, todayWeekStart].find((week) => addDays(week, 6) > today) ??
    addDays(todayWeekStart, 7);

  return (
    <main className={styles.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>作った料理</h1>
        <button
          type="button"
          className={leftIds.length > 0 ? ui.button : ui.primary}
          onClick={() => setAdding(true)}
        >
          作った料理を登録
        </button>
      </div>

      {rows.length === 0 ? (
        <p className={`${ui.card} ${ui.empty}`}>
          作った料理と食数を登録すると、献立に割り当てられます。
        </p>
      ) : (
        <>
          <section className={`${ui.card} ${styles.card}`}>
            <p className={styles.hint}>
              「あと」は、これから献立に入れられる食数です。捨てた分は減らしてください。冷凍庫の数は、昨日までの献立を食べたとみなした数です。
            </p>
            <ul>
              {rows.map(({ id, name }) => {
                const { left, planned, cookedOn } = status.get(id)!;
                return (
                  <CountRow
                    key={id}
                    name={name}
                    details={[
                      `冷凍庫に${left + planned}食`,
                      `献立に${planned}食`,
                      `${formatMonthDay(cookedOn)}に作成`,
                    ]}
                    countLabel="あと"
                    count={left}
                    onChange={(next) => {
                      setTouchedIds(new Set([...touchedIds, id]));
                      setCookedLeft(id, next);
                    }}
                    clearable
                  />
                );
              })}
            </ul>
          </section>
          <button
            type="button"
            className={ui.primary}
            disabled={leftIds.length === 0}
            onClick={() => onAssign(assignWeek)}
          >
            {formatWeekRange(assignWeek)}の献立に割り当てる
          </button>
        </>
      )}

      {adding && (
        <CookedForm
          today={today}
          status={status}
          effectiveDates={getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans)}
          onClose={() => setAdding(false)}
        />
      )}
    </main>
  );
}

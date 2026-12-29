import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { getCookedStatus } from '../../utils/cooked';
import { formatMonthDay, formatWeekRange } from '../../utils/date';
import { Dialog, DialogFooter } from '../common/Dialog';
import { CookedForm } from './CookedForm';
import { CountRow } from './CountRow';
import styles from './CookedDialog.module.css';
import ui from '../common/ui.module.css';

interface Props {
  today: string;
  assignWeek: string; // 割り当てる週の月曜日
  effectiveDates: Map<string, string>;
  onAssign: () => void;
  onClose: () => void;
}

/** 作った料理の登録と、まだ割り当てていない食数の確認・修正 */
export function CookedDialog({ today, assignWeek, effectiveDates, onAssign, onClose }: Props) {
  const { data, setCookedLeft } = useAppData();
  const status = getCookedStatus(data.cookedDishes, data.weekPlans, today);
  const leftIds = data.recipes.filter((r) => status.get(r.id)?.left).map((r) => r.id);
  // 0にした料理も、開いている間は残して戻せるようにする
  const [openedIds, setOpenedIds] = useState<ReadonlySet<string>>(new Set(leftIds));
  const [registering, setRegistering] = useState(leftIds.length === 0);

  if (registering) {
    return (
      <CookedForm
        today={today}
        status={status}
        effectiveDates={effectiveDates}
        onBack={leftIds.length > 0 ? () => setRegistering(false) : undefined}
        onSaved={() => setRegistering(false)}
        onClose={onClose}
      />
    );
  }

  const rows = data.recipes.filter((r) => openedIds.has(r.id) || leftIds.includes(r.id));
  const changeLeft = (recipeId: string, left: number) => {
    setOpenedIds(new Set([...openedIds, recipeId]));
    setCookedLeft(recipeId, left);
  };

  return (
    <Dialog
      key="list"
      title="作った料理"
      description="まだ献立に割り当てていない食数です。捨てた分は減らしてください。"
      onClose={onClose}
    >
      <ul className={styles.list}>
        {rows.map(({ id, name }) => {
          const { left, cookedOn } = status.get(id)!;
          return (
            <CountRow
              key={id}
              name={name}
              detail={`${formatMonthDay(cookedOn)}に作成`}
              count={left}
              onChange={(next) => changeLeft(id, next)}
              clearable
            />
          );
        })}
      </ul>
      <p className={styles.hint}>割り当てる週: {formatWeekRange(assignWeek)}</p>
      <DialogFooter>
        <button
          type="button"
          className={`${ui.button} ${styles.back}`}
          onClick={() => setRegistering(true)}
        >
          料理を追加
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={leftIds.length === 0}
          onClick={onAssign}
        >
          献立に割り当てる
        </button>
      </DialogFooter>
    </Dialog>
  );
}

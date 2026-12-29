import type { Recipe } from '../../types';
import type { CookedStatus } from '../../utils/cooked';
import { Icon } from '../common/Icon';
import styles from './CookedDialog.module.css';

interface Props {
  recipes: Recipe[];
  status: Map<string, CookedStatus>;
  onOpen: () => void;
}

/** まだ割り当てていない料理を1行で示し、押すと登録・割り当ての画面を開く */
export function CookedBar({ recipes, status, onOpen }: Props) {
  const dishes = recipes.flatMap(({ id, name }) => {
    const left = status.get(id)?.left ?? 0;
    return left > 0 ? [`${name} あと${left}食`] : [];
  });
  const isAllAssigned = [...status.values()].some((s) => s.isInUse);
  return (
    <button type="button" className={styles.bar} onClick={onOpen}>
      <Icon name="bowl" />
      <span className={styles.barTitle}>作った料理</span>
      <span className={styles.barText}>
        {dishes.join('・') || (isAllAssigned ? 'すべて割り当て済み' : '登録して献立に割り当てる')}
      </span>
      <Icon name="chevronRight" />
    </button>
  );
}

import type { FoodCategory } from '../../types';
import styles from './CategoryMark.module.css';

const CATEGORY_CLASS: Record<FoodCategory, string> = {
  赤: styles.red,
  黄: styles.yellow,
  緑: styles.green,
};

/** 食品群の丸印。filled=falseは「その食品群がまだ入っていない」ことを破線で表す */
export function CategoryPip({
  category,
  filled = true,
  label,
}: {
  category: FoodCategory;
  filled?: boolean;
  label?: string;
}) {
  return (
    <span
      className={filled ? `${styles.pip} ${CATEGORY_CLASS[category]}` : styles.pip}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {category}
    </span>
  );
}

export function CategoryDot({ category }: { category: FoodCategory }) {
  return <span className={`${styles.dot} ${CATEGORY_CLASS[category]}`} aria-hidden="true" />;
}

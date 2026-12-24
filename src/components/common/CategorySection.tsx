import type { ReactNode } from 'react';
import type { FoodCategory } from '../../types';
import { FOOD_CATEGORY_NAME } from '../../types';
import { CategoryPip } from './CategoryMark';
import styles from './CategorySection.module.css';
import ui from './ui.module.css';

/** 食品群ごとの一覧を入れるカード(食材マスタと週間サマリーで共用) */
export function CategorySection({
  category,
  children,
}: {
  category: FoodCategory;
  children: ReactNode;
}) {
  return (
    <section className={`${ui.card} ${styles.section}`}>
      <h2 className={styles.title}>
        <CategoryPip category={category} label={category} />
        {FOOD_CATEGORY_NAME[category]}
      </h2>
      {children}
    </section>
  );
}

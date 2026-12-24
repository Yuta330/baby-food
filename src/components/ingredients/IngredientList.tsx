import type { Ingredient } from '../../types';
import { FOOD_CATEGORIES } from '../../types';
import { formatYmd } from '../../utils/date';
import { hasNoPastRecord } from '../../utils/ingredientHistory';
import {
  matchesIngredientFilter,
  type ExperienceFilter,
  type RecommendationFilter,
} from '../../utils/ingredientFilter';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { CategorySection } from '../common/CategorySection';
import { Icon } from '../common/Icon';
import styles from './IngredientList.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  today: string;
  effectiveDates: Map<string, string>;
  ageMonths: number | null;
  recommendationFilter: RecommendationFilter;
  experienceFilter: ExperienceFilter;
  onEdit: (ingredient: Ingredient) => void;
  onDelete: (ingredient: Ingredient) => void;
}

/** 初めて食べた日の説明。自動推定(プランからの算出)と未来の予定は区別して見せる */
function describeRecord(
  effectiveDate: string | undefined,
  hasNoRecord: boolean,
  isAutoEstimate: boolean,
): string {
  if (!effectiveDate) return 'まだ食べていません';
  const date = formatYmd(effectiveDate);
  if (hasNoRecord) return `まだ・${date} に予定`;
  return `${isAutoEstimate ? '推定 ' : ''}${date} にはじめて`;
}

export function IngredientList({
  ingredients,
  today,
  effectiveDates,
  ageMonths,
  recommendationFilter,
  experienceFilter,
  onEdit,
  onDelete,
}: Props) {
  return (
    <div className={ui.columns}>
      {FOOD_CATEGORIES.map((category) => {
        const categoryItems = ingredients.filter((i) => i.category === category);
        const enriched = categoryItems.map((ingredient) => {
          const effectiveDate = effectiveDates.get(ingredient.id);
          return {
            ingredient,
            effectiveDate,
            isAutoEstimate: !ingredient.firstTriedDate && Boolean(effectiveDate),
            status: getRecommendationStatus(ingredient, ageMonths),
            hasNoRecord: hasNoPastRecord(effectiveDate, today),
          };
        });
        const items = enriched.filter(({ status, hasNoRecord }) =>
          matchesIngredientFilter(status, hasNoRecord, {
            recommendation: recommendationFilter,
            experience: experienceFilter,
          }),
        );
        return (
          <CategorySection key={category} category={category}>
            {categoryItems.length === 0 ? (
              <p className={styles.empty}>食材がありません</p>
            ) : items.length === 0 ? (
              <p className={styles.empty}>条件に合う食材がありません</p>
            ) : (
              <ul>
                {items.map(({ ingredient, effectiveDate, isAutoEstimate, status, hasNoRecord }) => (
                  <li key={ingredient.id} className={styles.item}>
                    <div className={styles.info}>
                      <div className={styles.nameRow}>
                        <span className={styles.name}>{ingredient.name}</span>
                        {status === 'notYetRecommended' && (
                          <span className={ui.badge}>非推奨 {ingredient.minAgeMonths}ヶ月から</span>
                        )}
                        {status === 'forbidden' && (
                          <span className={ui.badgeDanger}>
                            禁止 {ingredient.minAgeMonths}ヶ月から
                          </span>
                        )}
                      </div>
                      <div className={styles.record}>
                        {describeRecord(effectiveDate, hasNoRecord, isAutoEstimate)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`${ui.iconButton} ${ui.ghost}`}
                      aria-label={`${ingredient.name}を編集`}
                      onClick={() => onEdit(ingredient)}
                    >
                      <Icon name="pencil" size={15} />
                    </button>
                    <button
                      type="button"
                      className={`${ui.iconButton} ${ui.ghost}`}
                      aria-label={`${ingredient.name}を削除`}
                      onClick={() => onDelete(ingredient)}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CategorySection>
        );
      })}
    </div>
  );
}

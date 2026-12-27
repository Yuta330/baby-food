import { FOOD_CATEGORIES, FOOD_CATEGORY_NAME, type Ingredient } from '../../types';
import { formatYmd } from '../../utils/date';
import { hasNoPastRecord } from '../../utils/ingredientHistory';
import { matchesIngredientFilter, type IngredientFilters } from '../../utils/ingredientFilter';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { CategoryPip } from '../common/CategoryMark';
import styles from '../common/MasterList.module.css';
import ui from '../common/ui.module.css';

interface Props {
  ingredients: Ingredient[];
  today: string;
  effectiveDates: Map<string, string>;
  ageMonths: number | null;
  filters: IngredientFilters;
  query: string; // 検索語。見つからないときの説明に使う
  onEdit: (ingredient: Ingredient) => void;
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

/** 食品群ごとにまとめた食材の一覧。行を押すと編集する */
export function IngredientList({
  ingredients,
  today,
  effectiveDates,
  ageMonths,
  filters,
  query,
  onEdit,
}: Props) {
  const rows = ingredients
    .map((ingredient) => {
      const effectiveDate = effectiveDates.get(ingredient.id);
      const hasNoRecord = hasNoPastRecord(effectiveDate, today);
      return {
        ingredient,
        hasNoRecord,
        status: getRecommendationStatus(ingredient, ageMonths),
        record: describeRecord(effectiveDate, hasNoRecord, !ingredient.firstTriedDate),
      };
    })
    .filter(({ status, hasNoRecord }) => matchesIngredientFilter(status, hasNoRecord, filters));

  if (rows.length === 0) {
    return (
      <p className={`${ui.card} ${ui.empty}`}>
        {query
          ? `「${query}」に合う食材がありません`
          : ingredients.length === 0
            ? '食材がまだありません'
            : '条件に合う食材がありません'}
      </p>
    );
  }

  return FOOD_CATEGORIES.map((category) => {
    const items = rows.filter(({ ingredient }) => ingredient.category === category);
    if (items.length === 0) return null;
    return (
      <section key={category}>
        <h2 className={styles.heading}>
          <CategoryPip category={category} label={category} /> {FOOD_CATEGORY_NAME[category]}{' '}
          <span className={styles.count}>{items.length}品</span>
        </h2>
        <ul className={styles.list}>
          {items.map(({ ingredient, status, record }) => (
            <li key={ingredient.id}>
              <button
                type="button"
                className={`${styles.row} ${styles.single}`}
                onClick={() => onEdit(ingredient)}
              >
                <span className={styles.name}>{ingredient.name}</span>
                <span className={styles.usage}>{record}</span>
                {status !== 'recommended' && (
                  <span className={styles.items}>
                    <span className={status === 'forbidden' ? ui.badgeDanger : ui.badge}>
                      {status === 'forbidden' ? '禁止' : '非推奨'} {ingredient.minAgeMonths}
                      ヶ月から
                    </span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

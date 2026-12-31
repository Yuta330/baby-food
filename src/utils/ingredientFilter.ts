import type { RecommendationStatus } from './ingredientRecommendation';

export const INGREDIENT_FILTERS = ['すべて', 'まだ', '月齢が早い'] as const;
export type IngredientFilter = (typeof INGREDIENT_FILTERS)[number];

/** 食材の一覧の絞り込み。「まだ」は食べたことがないもの、「月齢が早い」は非推奨と禁止 */
export function matchesIngredientFilter(
  status: RecommendationStatus,
  hasNoRecord: boolean,
  filter: IngredientFilter,
): boolean {
  if (filter === 'まだ') return hasNoRecord;
  if (filter === '月齢が早い') return status !== 'recommended';
  return true;
}

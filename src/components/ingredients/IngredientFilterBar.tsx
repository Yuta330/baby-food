import type {
  ExperienceFilter,
  IngredientFilters,
  RecommendationFilter,
} from '../../utils/ingredientFilter';
import styles from './IngredientFilterBar.module.css';
import ui from '../common/ui.module.css';

interface Props {
  filters: IngredientFilters;
  onChange: (filters: IngredientFilters) => void;
}

export function IngredientFilterBar({ filters, onChange }: Props) {
  return (
    <div className={styles.bar}>
      <select
        className={ui.input}
        aria-label="推奨状況で絞り込み"
        value={filters.recommendation}
        onChange={(e) =>
          onChange({ ...filters, recommendation: e.target.value as RecommendationFilter })
        }
      >
        <option value="all">推奨: すべて</option>
        <option value="recommended">推奨</option>
        <option value="notYetRecommended">非推奨</option>
        <option value="forbidden">禁止</option>
      </select>
      <select
        className={ui.input}
        aria-label="経験で絞り込み"
        value={filters.experience}
        onChange={(e) => onChange({ ...filters, experience: e.target.value as ExperienceFilter })}
      >
        <option value="all">経験: すべて</option>
        <option value="noRecord">未経験(まだ)</option>
        <option value="hasRecord">経験済み</option>
      </select>
    </div>
  );
}

import type { Ingredient, Recipe } from '../../types';
import { formatMonthDay } from '../../utils/date';
import type { RecipeUsage } from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { CategoryDot } from '../common/CategoryMark';
import styles from './RecipeList.module.css';
import ui from '../common/ui.module.css';

interface Props {
  recipes: Recipe[];
  ingredients: Ingredient[];
  usage: Map<string, RecipeUsage>;
  onEdit: (recipe: Recipe) => void;
  onDelete: (recipe: Recipe) => void;
}

function formatUsage(usage: RecipeUsage | undefined): string {
  return usage
    ? `これまで${usage.count}回・最後は${formatMonthDay(usage.lastDate)}`
    : 'まだ食べていません';
}

export function RecipeList({ recipes, ingredients, usage, onEdit, onDelete }: Props) {
  const ingredientMap = new Map(ingredients.map((i) => [i.id, i]));

  if (recipes.length === 0) {
    return <p className={`${ui.card} ${ui.empty}`}>料理がまだありません</p>;
  }

  return (
    <ul className={ui.columns}>
      {recipes.map((recipe) => (
        <li key={recipe.id} className={`${ui.card} ${styles.card}`}>
          <h2 className={styles.name}>{recipe.name}</h2>
          <p className={styles.usage}>
            {getRecipeRole(recipe) ?? '区分なし'}・{formatUsage(usage.get(recipe.id))}
          </p>
          <ul className={styles.items}>
            {recipe.items.map((item, index) => {
              const ingredient = ingredientMap.get(item.ingredientId);
              return (
                <li key={index} className={styles.item}>
                  <CategoryDot category={ingredient?.category ?? '緑'} />
                  {ingredient?.name ?? '(削除された食材)'}
                </li>
              );
            })}
          </ul>
          <div className={styles.actions}>
            <button
              type="button"
              className={`${ui.danger} ${ui.ghost}`}
              aria-label={`${recipe.name}を削除`}
              onClick={() => onDelete(recipe)}
            >
              削除
            </button>
            <button
              type="button"
              className={`${ui.button} ${ui.ghost}`}
              aria-label={`${recipe.name}を編集`}
              onClick={() => onEdit(recipe)}
            >
              編集
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

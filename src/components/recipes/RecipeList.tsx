import { MEAL_ROLES, OTHER_ROLE, type Ingredient, type Recipe, type RecipeRole } from '../../types';
import { formatMonthDay } from '../../utils/date';
import type { RecipeUsage } from '../../utils/recipeInsight';
import { getRecipeRole } from '../../utils/weekMenu';
import { CategoryDot } from '../common/CategoryMark';
import styles from '../common/MasterList.module.css';
import ui from '../common/ui.module.css';

interface Props {
  recipes: Recipe[];
  ingredients: Ingredient[];
  usage: Map<string, RecipeUsage>;
  role: RecipeRole | undefined; // undefinedはすべて
  query: string; // 検索語。見つからないときの説明に使う
  onEdit: (recipe: Recipe) => void;
}

/** 区分ごとにまとめた料理の一覧。行を押すと編集する */
export function RecipeList({ recipes, ingredients, usage, role, query, onEdit }: Props) {
  const ingredientMap = new Map(ingredients.map((i) => [i.id, i]));
  // 区分のわからない料理は「その他」に入れる
  const groups = (role ? [role] : [...MEAL_ROLES, OTHER_ROLE])
    .map((r) => ({
      role: r,
      recipes: recipes.filter((recipe) => (getRecipeRole(recipe) ?? OTHER_ROLE) === r),
    }))
    .filter((group) => group.recipes.length > 0);

  if (groups.length === 0) {
    return (
      <p className={`${ui.card} ${ui.empty}`}>
        {query
          ? `「${query}」に合う料理がありません${role ? `(${role}で絞り込み中)` : ''}`
          : `${role ? `${role}の` : ''}料理がまだありません`}
      </p>
    );
  }

  return groups.map((group) => (
    <section key={group.role}>
      <h2 className={styles.heading}>
        {group.role} <span className={styles.count}>{group.recipes.length}品</span>
      </h2>
      <ul className={styles.list}>
        {group.recipes.map((recipe) => {
          const used = usage.get(recipe.id);
          return (
            <li key={recipe.id}>
              <button type="button" className={styles.row} onClick={() => onEdit(recipe)}>
                <span className={styles.name}>{recipe.name}</span>
                <span className={styles.usage}>
                  {used ? `${used.count}回・最後${formatMonthDay(used.lastDate)}` : 'まだ食べていません'}
                </span>
                <span className={styles.items}>
                  {!getRecipeRole(recipe) && <span className={styles.noRole}>区分が未設定</span>}
                  {recipe.items.map((item, index) => {
                    const ingredient = ingredientMap.get(item.ingredientId);
                    return (
                      <span key={index} className={styles.item}>
                        <CategoryDot category={ingredient?.category ?? '緑'} />
                        {ingredient?.name ?? '(削除された食材)'}
                      </span>
                    );
                  })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  ));
}

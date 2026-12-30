import { useState } from 'react';
import { MEAL_ROLES, OTHER_ROLE, type Recipe, type RecipeItem } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { toDateKey } from '../../utils/date';
import { getCookedStatus, isInStock } from '../../utils/cooked';
import { createId } from '../../utils/id';
import { getRecipeUsageMap, searchRecipes } from '../../utils/recipeInsight';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ROLE_SHORT } from '../common/roleShort';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import { RecipeForm } from './RecipeForm';
import { RecipeList } from './RecipeList';
import styles from '../common/MasterList.module.css';

const ALL = 'すべて';
const FILTERS = [ALL, ...MEAL_ROLES, OTHER_ROLE] as const;
type Filter = (typeof FILTERS)[number];

interface Props {
  query: string; // 検索語
  onQueryClear: () => void;
  adding: boolean; // 追加画面を開いているか
  onAddClose: () => void;
}

export function RecipeMasterPage({ query, onQueryClear, adding, onAddClose }: Props) {
  const { data, addRecipe, updateRecipe, deleteRecipe } = useAppData();
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [deleting, setDeleting] = useState<Recipe | null>(null);
  const [filter, setFilter] = useState<Filter>(ALL);
  const toast = useToast();
  const filterRole = filter === ALL ? undefined : filter;

  const today = toDateKey(new Date());
  const cookedStatus = getCookedStatus(data.cookedDishes, data.weekPlans, today);
  // 利用回数を渡さず、作った料理を先にするほかはマスタの並び順のままにする
  const found = searchRecipes(
    data.recipes,
    query,
    new Map(data.ingredients.map((i) => [i.id, i])),
    new Map(),
  ).sort(
    (a, b) =>
      Number(isInStock(cookedStatus.get(b.id))) - Number(isInStock(cookedStatus.get(a.id))),
  );

  // 保存した料理が絞り込みから外れて見えなくなるときは、絞り込みを解く
  const showSaved = (role: Filter = OTHER_ROLE) => {
    if (role !== filter) setFilter(ALL);
  };

  return (
    <>
      <div className={styles.filter}>
        <Segmented
          label="種類で絞り込み"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
          getLabel={(option) => (option === ALL ? ALL : ROLE_SHORT[option])}
        />
      </div>

      {adding && (
        <RecipeForm
          ingredients={data.ingredients}
          defaultName={found.length === 0 ? query.trim() : ''} // 探してもなかった料理は、その名前で始める
          defaultRole={filterRole}
          onSave={(name, items: RecipeItem[], role) => {
            addRecipe({ id: createId(), name, items, role });
            toast(`${name}を追加しました`);
            showSaved(role);
            onQueryClear();
            onAddClose();
          }}
          onCancel={onAddClose}
        />
      )}

      {editing && (
        <RecipeForm
          key={editing.id}
          ingredients={data.ingredients}
          initial={editing}
          onSave={(name, items, role) => {
            updateRecipe({ id: editing.id, name, items, role });
            toast(`${name}を保存しました`);
            showSaved(role);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
          onDelete={() => setDeleting(editing)}
        />
      )}

      <RecipeList
        recipes={found}
        query={query.trim()}
        ingredients={data.ingredients}
        usage={getRecipeUsageMap(data.weekPlans, today)}
        role={filterRole}
        onEdit={setEditing}
      />

      {deleting && (
        <ConfirmDialog
          title={`「${deleting.name}」を削除しますか?`}
          description="プランに追加済みの料理は、名前も食材もそのまま残ります。"
          confirmLabel="削除する"
          onConfirm={() => {
            deleteRecipe(deleting.id);
            toast(`${deleting.name}を削除しました`);
            setEditing(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

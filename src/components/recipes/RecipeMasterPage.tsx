import { useState } from 'react';
import { MEAL_ROLES, OTHER_ROLE, type Recipe, type RecipeItem } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { toDateKey } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecipeUsageMap } from '../../utils/recipeInsight';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ROLE_SHORT } from '../common/roleShort';
import { Segmented } from '../common/Segmented';
import { useToast } from '../common/Toast';
import { RecipeForm } from './RecipeForm';
import { RecipeList } from './RecipeList';
import styles from './RecipeList.module.css';
import ui from '../common/ui.module.css';

const ALL = 'すべて';
const FILTERS = [ALL, ...MEAL_ROLES, OTHER_ROLE] as const;
type Filter = (typeof FILTERS)[number];

export function RecipeMasterPage() {
  const { data, addRecipe, updateRecipe, deleteRecipe } = useAppData();
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Recipe | null>(null);
  const [filter, setFilter] = useState<Filter>(ALL);
  const toast = useToast();
  const filterRole = filter === ALL ? undefined : filter;

  // 保存した料理が絞り込みから外れて見えなくなるときは、絞り込みを解く
  const showSaved = (role: Filter = OTHER_ROLE) => {
    if (role !== filter) setFilter(ALL);
  };

  return (
    <main className={styles.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>料理マスタ</h1>
        <button type="button" className={ui.primary} onClick={() => setAdding(true)}>
          料理を追加
        </button>
      </div>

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
          defaultRole={filterRole}
          onSave={(name, items: RecipeItem[], role) => {
            addRecipe({ id: createId(), name, items, role });
            toast(`${name}を追加しました`);
            showSaved(role);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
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
        recipes={data.recipes}
        ingredients={data.ingredients}
        usage={getRecipeUsageMap(data.weekPlans, toDateKey(new Date()))}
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
    </main>
  );
}

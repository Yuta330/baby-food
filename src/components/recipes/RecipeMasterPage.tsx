import { useState } from 'react';
import type { Recipe, RecipeItem } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { toDateKey } from '../../utils/date';
import { createId } from '../../utils/id';
import { getRecipeUsageMap } from '../../utils/recipeInsight';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import { RecipeForm } from './RecipeForm';
import { RecipeList } from './RecipeList';
import ui from '../common/ui.module.css';

export function RecipeMasterPage() {
  const { data, addRecipe, updateRecipe, deleteRecipe } = useAppData();
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Recipe | null>(null);
  const toast = useToast();

  return (
    <main className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>料理マスタ</h1>
        <button type="button" className={ui.primary} onClick={() => setAdding(true)}>
          料理を追加
        </button>
      </div>

      {adding && (
        <RecipeForm
          ingredients={data.ingredients}
          onSave={(name, items: RecipeItem[], role) => {
            addRecipe({ id: createId(), name, items, role });
            toast(`${name}を追加しました`);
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
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      <RecipeList
        recipes={data.recipes}
        ingredients={data.ingredients}
        usage={getRecipeUsageMap(data.weekPlans, toDateKey(new Date()))}
        onEdit={setEditing}
        onDelete={setDeleting}
      />

      {deleting && (
        <ConfirmDialog
          title={`「${deleting.name}」を削除しますか?`}
          description="プランに追加済みの料理は、名前も食材もそのまま残ります。"
          confirmLabel="削除する"
          onConfirm={() => {
            deleteRecipe(deleting.id);
            toast(`${deleting.name}を削除しました`);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  );
}

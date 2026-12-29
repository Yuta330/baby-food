import { useState } from 'react';
import type { Ingredient, WeekPlan } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { createId } from '../../utils/id';
import { getAgeInMonths, toDateKey } from '../../utils/date';
import { normalizeText } from '../../utils/recipeInsight';
import { getEffectiveFirstTriedDateMap, hasNoPastRecord } from '../../utils/ingredientHistory';
import { DEFAULT_INGREDIENT_FILTERS } from '../../utils/ingredientFilter';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import { IngredientFilterBar } from './IngredientFilterBar';
import { IngredientForm } from './IngredientForm';
import { IngredientList } from './IngredientList';

function countUsage(ingredientId: string, weekPlans: WeekPlan[]): number {
  let count = 0;
  for (const week of weekPlans) {
    for (const day of week.days) {
      for (const meal of day.meals) {
        count += meal.entries.filter((e) => e.ingredientId === ingredientId).length;
      }
    }
  }
  return count;
}

interface Props {
  query: string; // 検索語
  onQueryClear: () => void;
  adding: boolean; // 追加画面を開いているか
  onAddClose: () => void;
}

export function IngredientMasterPage({ query, onQueryClear, adding, onAddClose }: Props) {
  const { data, addIngredient, updateIngredient, deleteIngredient } = useAppData();
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [deleting, setDeleting] = useState<Ingredient | null>(null);
  const toast = useToast();
  const [filters, setFilters] = useState(DEFAULT_INGREDIENT_FILTERS);
  const today = toDateKey(new Date());
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, today);

  const keyword = normalizeText(query);
  const found = data.ingredients.filter((i) => normalizeText(i.name).includes(keyword));

  const deletingUsage = deleting ? countUsage(deleting.id, data.weekPlans) : 0;

  return (
    <>
      {adding && (
        <IngredientForm
          ingredients={data.ingredients}
          defaultName={found.length === 0 ? query.trim() : ''} // 探してもなかった食材は、その名前で始める
          onSave={(values) => {
            addIngredient({ id: createId(), ...values });
            toast(`${values.name}を追加しました`);
            setFilters(DEFAULT_INGREDIENT_FILTERS); // 追加した食材が隠れないようにする
            onQueryClear();
            onAddClose();
          }}
          onCancel={onAddClose}
        />
      )}

      {editing && (
        <IngredientForm
          key={editing.id}
          ingredients={data.ingredients}
          initial={editing}
          eatenInPlan={
            !editing.tried && !hasNoPastRecord(effectiveDates.get(editing.id), today)
          }
          onSave={(values) => {
            updateIngredient({ id: editing.id, ...values });
            toast(`${values.name}を保存しました`);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
          onDelete={() => setDeleting(editing)}
        />
      )}

      <IngredientFilterBar filters={filters} onChange={setFilters} />

      <IngredientList
        ingredients={found}
        query={query.trim()}
        today={today}
        effectiveDates={effectiveDates}
        ageMonths={ageMonths}
        filters={filters}
        onEdit={setEditing}
      />

      {deleting && (
        <ConfirmDialog
          title={`「${deleting.name}」を削除しますか?`}
          description={
            deletingUsage > 0
              ? `${deletingUsage}件のプランで使用中です。プランには「(削除された食材)」として残ります。`
              : 'この食材はプランで使われていません。'
          }
          confirmLabel="削除する"
          onConfirm={() => {
            deleteIngredient(deleting.id);
            toast(`${deleting.name}を削除しました`);
            setEditing(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

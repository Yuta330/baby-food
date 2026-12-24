import { useState } from 'react';
import type { FoodCategory, Ingredient, WeekPlan } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { createId } from '../../utils/id';
import { getAgeInMonths, toDateKey } from '../../utils/date';
import { getEffectiveFirstTriedDateMap } from '../../utils/ingredientHistory';
import {
  DEFAULT_INGREDIENT_FILTERS,
  type ExperienceFilter,
  type RecommendationFilter,
} from '../../utils/ingredientFilter';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import { IngredientFilterBar } from './IngredientFilterBar';
import { IngredientForm } from './IngredientForm';
import { IngredientList } from './IngredientList';
import ui from '../common/ui.module.css';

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

export function IngredientMasterPage() {
  const { data, addIngredient, updateIngredient, deleteIngredient } = useAppData();
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Ingredient | null>(null);
  const toast = useToast();
  const [recommendationFilter, setRecommendationFilter] = useState<RecommendationFilter>(
    DEFAULT_INGREDIENT_FILTERS.recommendation,
  );
  const [experienceFilter, setExperienceFilter] = useState<ExperienceFilter>(
    DEFAULT_INGREDIENT_FILTERS.experience,
  );
  const today = toDateKey(new Date());
  const effectiveDates = getEffectiveFirstTriedDateMap(data.ingredients, data.weekPlans);
  const ageMonths = getAgeInMonths(data.settings.babyBirthday, today);

  const deletingUsage = deleting ? countUsage(deleting.id, data.weekPlans) : 0;

  return (
    <main className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>食材マスタ</h1>
        <button type="button" className={ui.primary} onClick={() => setAdding(true)}>
          食材を追加
        </button>
      </div>

      {adding && (
        <IngredientForm
          onSave={(
            name,
            category: FoodCategory,
            firstTriedDate,
            minAgeMonths,
            prohibited,
            defaultGrams,
          ) => {
            addIngredient({
              id: createId(),
              name,
              category,
              firstTriedDate,
              minAgeMonths,
              prohibited,
              defaultGrams,
            });
            toast(`${name}を追加しました`);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      {editing && (
        <IngredientForm
          key={editing.id}
          initial={editing}
          onSave={(name, category, firstTriedDate, minAgeMonths, prohibited, defaultGrams) => {
            updateIngredient({
              id: editing.id,
              name,
              category,
              firstTriedDate,
              minAgeMonths,
              prohibited,
              defaultGrams,
            });
            toast(`${name}を保存しました`);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      <IngredientFilterBar
        recommendation={recommendationFilter}
        experience={experienceFilter}
        onRecommendationChange={setRecommendationFilter}
        onExperienceChange={setExperienceFilter}
      />

      <IngredientList
        ingredients={data.ingredients}
        today={today}
        effectiveDates={effectiveDates}
        ageMonths={ageMonths}
        recommendationFilter={recommendationFilter}
        experienceFilter={experienceFilter}
        onEdit={setEditing}
        onDelete={setDeleting}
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
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  );
}

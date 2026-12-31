import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/context/AppDataContext';
import { appDataReducer } from '../../src/context/AppDataContext';
import type { AppData } from '../../src/types';
import { setGroupIngredients, splitMealEntries } from '../../src/utils/mealEntries';

function emptyState(): AppData {
  return { ingredients: [], weekPlans: [], settings: {}, recipes: [], cookedDishes: [] };
}

describe('appDataReducer / ADD_ENTRIES', () => {
  it('週・日が未作成の状態からでも遅延生成してエントリを追加する', () => {
    const action: Action = {
      type: 'ADD_ENTRIES',
      weekStartDate: '2026-07-20',
      date: '2026-07-22',
      mealIndex: 0,
      entries: [{ id: 'e1', ingredientId: 'a' }],
    };
    const next = appDataReducer(emptyState(), action);

    const week = next.weekPlans.find((w) => w.weekStartDate === '2026-07-20');
    expect(week).toBeDefined();
    expect(week?.days).toHaveLength(7);
    const day = week?.days.find((d) => d.date === '2026-07-22');
    expect(day?.meals[0].entries).toEqual([{ id: 'e1', ingredientId: 'a' }]);
  });

  it('mealIndexが現在のmeals.lengthを超える場合は空mealで埋めてから追加する', () => {
    const action: Action = {
      type: 'ADD_ENTRIES',
      weekStartDate: '2026-07-20',
      date: '2026-07-22',
      mealIndex: 2,
      entries: [{ id: 'e1', ingredientId: 'a' }],
    };
    const next = appDataReducer(emptyState(), action);

    const day = next.weekPlans[0].days.find((d) => d.date === '2026-07-22');
    expect(day?.meals).toHaveLength(3);
    expect(day?.meals[0].entries).toEqual([]);
    expect(day?.meals[1].entries).toEqual([]);
    expect(day?.meals[2].entries).toEqual([{ id: 'e1', ingredientId: 'a' }]);
  });
});

describe('appDataReducer / DELETE_ENTRY', () => {
  function stateWithTwoEntries(): AppData {
    const withFirst = appDataReducer(emptyState(), {
      type: 'ADD_ENTRIES',
      weekStartDate: '2026-07-20',
      date: '2026-07-22',
      mealIndex: 0,
      entries: [{ id: 'e1', ingredientId: 'a' }],
    });
    return appDataReducer(withFirst, {
      type: 'ADD_ENTRIES',
      weekStartDate: '2026-07-20',
      date: '2026-07-22',
      mealIndex: 0,
      entries: [{ id: 'e2', ingredientId: 'b' }],
    });
  }

  it('DELETE_ENTRYはentryId一致の要素のみ削除する', () => {
    const next = appDataReducer(stateWithTwoEntries(), {
      type: 'DELETE_ENTRY',
      weekStartDate: '2026-07-20',
      date: '2026-07-22',
      mealIndex: 0,
      entryId: 'e1',
    });
    const entries = next.weekPlans[0].days.find((d) => d.date === '2026-07-22')?.meals[0].entries;
    expect(entries).toEqual([{ id: 'e2', ingredientId: 'b' }]);
  });
});

describe('appDataReducer / 料理と献立の連動', () => {
  const at = { weekStartDate: '2026-07-20', date: '2026-07-22', mealIndex: 0 };
  const recipe = { id: 'r1', name: 'おやき', items: [{ ingredientId: 'a' }] };
  const entriesOf = (state: AppData) =>
    state.weekPlans[0].days.find((d) => d.date === at.date)!.meals[0].entries;
  const grouped = () =>
    appDataReducer(
      { ...emptyState(), recipes: [recipe] },
      {
        type: 'ADD_ENTRIES',
        ...at,
        entries: [
          { id: 'e1', ingredientId: 'a', recipeId: 'r1', recipeGroupId: 'g1' },
          { id: 'e2', ingredientId: 'b' },
        ],
      },
    );
  const update = (ids: string[]) => {
    const [group] = splitMealEntries(entriesOf(grouped())).groups;
    return entriesOf(
      appDataReducer(grouped(), {
        type: 'UPDATE_RECIPE_GROUP',
        ...at,
        recipeGroupId: 'g1',
        entries: setGroupIngredients(group, new Set(ids)),
      }),
    );
  };

  it('UPDATE_RECIPE_GROUPは料理の食材だけを入れ替え、単品の食材には触れない', () => {
    expect(update(['a', 'c'])).toMatchObject([
      { id: 'e2', ingredientId: 'b' },
      { id: 'e1', ingredientId: 'a' },
      { ingredientId: 'c', recipeId: 'r1', recipeGroupId: 'g1' },
    ]);
    expect(update([]).map((e) => e.id)).toEqual(['e2']);
  });

  it('DELETE_RECIPEはマスタから消した料理の名前を献立に残す', () => {
    const next = appDataReducer(grouped(), { type: 'DELETE_RECIPE', id: 'r1' });
    expect(next.recipes).toEqual([]);
    expect(entriesOf(next).map((e) => e.recipeName)).toEqual(['おやき', undefined]);
  });
});

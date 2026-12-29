import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react';
import type {
  AppData,
  DayPlan,
  Ingredient,
  Meal,
  MealCountSchedule,
  CookedDish,
  PlanEntry,
  Recipe,
  WeekPlan,
} from '../types';
import { presetIngredients } from '../data/presetIngredients';
import { presetRecipes } from '../data/presetRecipes';
import { getWeekDates, toDateKey } from '../utils/date';
import { assignCooked, withCookedLeft } from '../utils/cooked';
import { createId } from '../utils/id';
import { migrateFirstTriedDate } from '../utils/ingredientHistory';
import type { MealChange } from '../utils/weekMenu';

const STORAGE_KEY = `babyFoodApp.v2${import.meta.env.VITE_STORAGE_KEY_SUFFIX ?? ''}`;
const LEGACY_STORAGE_KEY = 'babyFoodApp.v1';

export type Action =
  | { type: 'ADD_INGREDIENT'; ingredient: Ingredient }
  | { type: 'UPDATE_INGREDIENT'; ingredient: Ingredient }
  | { type: 'DELETE_INGREDIENT'; id: string }
  | { type: 'ADD_ENTRY'; weekStartDate: string; date: string; mealIndex: number; entry: PlanEntry }
  | { type: 'ADD_ENTRIES'; weekStartDate: string; date: string; mealIndex: number; entries: PlanEntry[] }
  | { type: 'UPDATE_ENTRY'; weekStartDate: string; date: string; mealIndex: number; entry: PlanEntry }
  | { type: 'DELETE_ENTRY'; weekStartDate: string; date: string; mealIndex: number; entryId: string }
  | { type: 'UPDATE_WEEK_MENU'; weekStartDate: string; changes: MealChange[] }
  | { type: 'SET_BABY_BIRTHDAY'; babyBirthday: string | undefined }
  | { type: 'SET_MEAL_COUNT_SCHEDULE'; schedule: MealCountSchedule }
  | { type: 'ADD_RECIPE'; recipe: Recipe }
  | { type: 'UPDATE_RECIPE'; recipe: Recipe }
  | { type: 'DELETE_RECIPE'; id: string }
  | { type: 'ADD_COOKED_DISHES'; cookedDishes: CookedDish[] }
  | { type: 'SET_COOKED_LEFT'; recipeId: string; left: number }
  | {
      type: 'GROUP_ENTRIES_AS_RECIPE';
      weekStartDate: string;
      date: string;
      mealIndex: number;
      entryIds: string[];
      recipe: Recipe;
      recipeGroupId: string;
    }
  | {
      type: 'DELETE_RECIPE_GROUP';
      weekStartDate: string;
      date: string;
      mealIndex: number;
      recipeGroupId: string;
    }
  | { type: 'MARK_BACKUP_SAVED'; date: string }
  | { type: 'SNOOZE_BACKUP'; until: string }
  | { type: 'REPLACE_ALL'; data: AppData };

function createEmptyMeal(): Meal {
  return { id: createId(), entries: [] };
}

function createEmptyWeekPlan(weekStartDate: string): WeekPlan {
  return {
    weekStartDate,
    days: getWeekDates(weekStartDate).map((date): DayPlan => ({ date, meals: [createEmptyMeal()] })),
  };
}

function updateDay(weekPlan: WeekPlan, date: string, update: (day: DayPlan) => DayPlan): WeekPlan {
  return {
    ...weekPlan,
    days: weekPlan.days.map((day) => (day.date === date ? update(day) : day)),
  };
}

function updateMealAt(day: DayPlan, mealIndex: number, update: (meal: Meal) => Meal): DayPlan {
  const meals =
    day.meals.length > mealIndex
      ? day.meals
      : [...day.meals, ...Array.from({ length: mealIndex + 1 - day.meals.length }, createEmptyMeal)];
  return {
    ...day,
    meals: meals.map((meal, i) => (i === mealIndex ? update(meal) : meal)),
  };
}

function withWeekPlan(
  weekPlans: WeekPlan[],
  weekStartDate: string,
  update: (weekPlan: WeekPlan) => WeekPlan,
): WeekPlan[] {
  const existing = weekPlans.find((w) => w.weekStartDate === weekStartDate);
  const base = existing ?? createEmptyWeekPlan(weekStartDate);
  const updated = update(base);
  return existing
    ? weekPlans.map((w) => (w.weekStartDate === weekStartDate ? updated : w))
    : [...weekPlans, updated];
}

/** 料理マスタから消える料理の名前を献立側に残し、過去に何を食べたかを追えるようにする */
function keepRecipeNameInPlans(weekPlans: WeekPlan[], recipe: Recipe | undefined): WeekPlan[] {
  if (!recipe) return weekPlans;
  return weekPlans.map((week) => ({
    ...week,
    days: week.days.map((day) => ({
      ...day,
      meals: day.meals.map((meal) => ({
        ...meal,
        entries: meal.entries.map((e) =>
          e.recipeId === recipe.id ? { ...e, recipeName: recipe.name } : e,
        ),
      })),
    })),
  }));
}

export function appDataReducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'ADD_INGREDIENT':
      return { ...state, ingredients: [...state.ingredients, action.ingredient] };
    case 'UPDATE_INGREDIENT':
      return {
        ...state,
        ingredients: state.ingredients.map((i) =>
          i.id === action.ingredient.id ? action.ingredient : i,
        ),
      };
    case 'DELETE_INGREDIENT':
      return {
        ...state,
        ingredients: state.ingredients.filter((i) => i.id !== action.id),
      };
    case 'ADD_ENTRY':
      return {
        ...state,
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: [...meal.entries, action.entry],
            })),
          ),
        ),
      };
    case 'ADD_ENTRIES':
      return {
        ...state,
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: [
                ...meal.entries,
                ...assignCooked(action.entries, action.date, state.cookedDishes, state.weekPlans),
              ],
            })),
          ),
        ),
      };
    case 'UPDATE_ENTRY':
      return {
        ...state,
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: meal.entries.map((e) => (e.id === action.entry.id ? action.entry : e)),
            })),
          ),
        ),
      };
    case 'DELETE_ENTRY':
      return {
        ...state,
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: meal.entries.filter((e) => e.id !== action.entryId),
            })),
          ),
        ),
      };
    case 'UPDATE_WEEK_MENU': {
      const updateMeals = (
        weekPlans: WeekPlan[],
        change: MealChange,
        update: (entries: PlanEntry[]) => PlanEntry[],
      ) =>
        withWeekPlan(weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, change.date, (day) =>
            updateMealAt(day, change.mealIndex, (meal) => ({
              ...meal,
              entries: update(meal.entries),
            })),
          ),
        );
      // 外した分の作った料理も割り当てられるよう、すべて外してから加える
      const removed = action.changes.reduce(
        (weekPlans, change) =>
          updateMeals(weekPlans, change, (entries) =>
            entries.filter((e) => !change.removedEntryIds.includes(e.id)),
          ),
        state.weekPlans,
      );
      return {
        ...state,
        weekPlans: action.changes.reduce(
          (weekPlans, change) =>
            updateMeals(weekPlans, change, (entries) => [
              ...entries,
              ...assignCooked(change.addedEntries, change.date, state.cookedDishes, weekPlans),
            ]),
          removed,
        ),
      };
    }
    case 'SET_BABY_BIRTHDAY':
      return { ...state, settings: { ...state.settings, babyBirthday: action.babyBirthday } };
    case 'SET_MEAL_COUNT_SCHEDULE':
      return { ...state, settings: { ...state.settings, mealCountSchedule: action.schedule } };
    case 'ADD_RECIPE':
      return { ...state, recipes: [...state.recipes, action.recipe] };
    case 'UPDATE_RECIPE':
      return {
        ...state,
        recipes: state.recipes.map((r) => (r.id === action.recipe.id ? action.recipe : r)),
      };
    case 'DELETE_RECIPE':
      return {
        ...state,
        weekPlans: keepRecipeNameInPlans(
          state.weekPlans,
          state.recipes.find((r) => r.id === action.id),
        ),
        recipes: state.recipes.filter((r) => r.id !== action.id),
        cookedDishes: state.cookedDishes.filter((c) => c.recipeId !== action.id),
      };
    case 'ADD_COOKED_DISHES':
      return { ...state, cookedDishes: [...state.cookedDishes, ...action.cookedDishes] };
    case 'SET_COOKED_LEFT':
      return {
        ...state,
        cookedDishes: withCookedLeft(
          state.cookedDishes,
          state.weekPlans,
          action.recipeId,
          action.left,
        ),
      };
    case 'GROUP_ENTRIES_AS_RECIPE':
      return {
        ...state,
        recipes: [...state.recipes, action.recipe],
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: meal.entries.map((e) =>
                action.entryIds.includes(e.id)
                  ? {
                      ...e,
                      recipeId: action.recipe.id,
                      recipeGroupId: action.recipeGroupId,
                    }
                  : e,
              ),
            })),
          ),
        ),
      };
    case 'DELETE_RECIPE_GROUP':
      return {
        ...state,
        weekPlans: withWeekPlan(state.weekPlans, action.weekStartDate, (weekPlan) =>
          updateDay(weekPlan, action.date, (day) =>
            updateMealAt(day, action.mealIndex, (meal) => ({
              ...meal,
              entries: meal.entries.filter((e) => e.recipeGroupId !== action.recipeGroupId),
            })),
          ),
        ),
      };
    case 'MARK_BACKUP_SAVED':
      return {
        ...state,
        settings: { ...state.settings, lastBackupDate: action.date, backupSnoozedUntil: undefined },
      };
    case 'SNOOZE_BACKUP':
      return { ...state, settings: { ...state.settings, backupSnoozedUntil: action.until } };
    case 'REPLACE_ALL':
      return migrateAppData(action.data);
    default:
      return state;
  }
}

interface LegacyDayPlan {
  date: string;
  entries: PlanEntry[];
}

interface LegacyWeekPlan {
  weekStartDate: string;
  days: LegacyDayPlan[];
}

function migrateLegacyWeekPlans(weekPlans: unknown): WeekPlan[] {
  if (!Array.isArray(weekPlans)) return [];
  return (weekPlans as LegacyWeekPlan[]).map((week) => ({
    weekStartDate: week.weekStartDate,
    days: (week.days ?? []).map((day) => ({
      date: day.date,
      meals: [{ id: createId(), entries: Array.isArray(day.entries) ? day.entries : [] }],
    })),
  }));
}

function loadLegacyAppData(): AppData | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : presetIngredients,
      weekPlans: migrateLegacyWeekPlans(parsed.weekPlans),
      settings: {},
      recipes: [],
      cookedDishes: [],
    };
  } catch {
    return null;
  }
}

const PRESET_MAP = new Map(presetIngredients.map((i) => [i.id, i]));
// この機能で新規追加したプリセットのみ対象(過去に削除された他のプリセットは復活させない)。
// 新しいプリセットをpresetIngredients.tsに追加する際は、既存ユーザーにも反映されるよう
// 必ずここにもidを追記すること(忘れるとpresetRecommendationsSeeded済みの既存ユーザーには
// 永久に反映されない)。
const NEW_PRESET_IDS = ['preset-honey'];

function backfillRecommendationData(ingredients: Ingredient[]): Ingredient[] {
  const merged = ingredients.map((ing) => {
    const preset = PRESET_MAP.get(ing.id);
    if (!preset || ing.minAgeMonths !== undefined) return ing;
    return { ...ing, minAgeMonths: preset.minAgeMonths, prohibited: preset.prohibited };
  });
  const existingIds = new Set(merged.map((i) => i.id));
  const missing = presetIngredients.filter(
    (p) => NEW_PRESET_IDS.includes(p.id) && !existingIds.has(p.id),
  );
  return [...merged, ...missing];
}

// 既存プリセットへの月齢データ補完と新規プリセットの追加を1回だけ行う。
// loadAppData(起動時)とREPLACE_ALL(バックアップ復元時)の両方から呼ぶことで、
// 復元直後もマイグレーション未適用のまま放置されないようにする。
function seedNewPresetsAndBackfill(data: AppData): AppData {
  if (data.settings.presetRecommendationsSeeded) return data;
  return {
    ...data,
    ingredients: backfillRecommendationData(data.ingredients),
    settings: { ...data.settings, presetRecommendationsSeeded: true },
  };
}

// 「米(10倍がゆ)」食材を「米」食材+「10倍がゆ」料理に置き換える1回限りの移行。
// 食材名の強制上書きを含む破壊的変更のため、presetRecommendationsSeededとは独立した
// フラグ(kayuRecipeMigrated)で1回のみ実行する。
// このマイグレーションはkayuRecipeMigratedフラグにより1ユーザーにつき1回しか実行されないため、
// 「過去に削除されたプリセット料理を復活させない」ための許可リストは不要
// (実行時点でpreset-recipe-kayuをユーザーが削除している余地がそもそもない)。
// 参照先の食材が削除済みの場合は壊れた料理を残さないよう追加しない。
function migrateKayuToRecipe(data: AppData): AppData {
  if (data.settings.kayuRecipeMigrated) return data;
  const ingredientIds = new Set(data.ingredients.map((i) => i.id));
  const existingRecipeIds = new Set(data.recipes.map((r) => r.id));
  const newRecipes = presetRecipes.filter(
    (r) => !existingRecipeIds.has(r.id) && r.items.every((item) => ingredientIds.has(item.ingredientId)),
  );
  return {
    ...data,
    ingredients: data.ingredients.map((ing) =>
      ing.id === 'preset-kayu' ? { ...ing, name: '米' } : ing,
    ),
    recipes: newRecipes.length > 0 ? [...data.recipes, ...newRecipes] : data.recipes,
    settings: { ...data.settings, kayuRecipeMigrated: true },
  };
}

/** 読み込んだデータ(起動時・バックアップの復元時)を今の形にそろえる */
function migrateAppData(data: AppData): AppData {
  const migrated = migrateKayuToRecipe(seedNewPresetsAndBackfill(data));
  return {
    ...migrated,
    ingredients: migrateFirstTriedDate(migrated.ingredients, toDateKey(new Date())),
  };
}

function loadAppData(): AppData {
  const base = ((): AppData => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return (
          loadLegacyAppData() ?? {
            ingredients: presetIngredients,
            weekPlans: [],
            settings: {},
            recipes: [],
            cookedDishes: [],
          }
        );
      }
      const parsed = JSON.parse(raw);
      return {
        ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : presetIngredients,
        weekPlans: Array.isArray(parsed.weekPlans) ? parsed.weekPlans : [],
        settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {},
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        cookedDishes: Array.isArray(parsed.cookedDishes) ? parsed.cookedDishes : [],
      };
    } catch {
      return { ingredients: presetIngredients, weekPlans: [], settings: {}, recipes: [], cookedDishes: [] };
    }
  })();

  return migrateAppData(base);
}

function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 保存に失敗しても画面操作は継続させる(容量超過等)
  }
}

interface AppDataContextValue {
  data: AppData;
  addIngredient: (ingredient: Ingredient) => void;
  updateIngredient: (ingredient: Ingredient) => void;
  deleteIngredient: (id: string) => void;
  addEntry: (weekStartDate: string, date: string, mealIndex: number, entry: PlanEntry) => void;
  addEntries: (weekStartDate: string, date: string, mealIndex: number, entries: PlanEntry[]) => void;
  updateEntry: (weekStartDate: string, date: string, mealIndex: number, entry: PlanEntry) => void;
  deleteEntry: (weekStartDate: string, date: string, mealIndex: number, entryId: string) => void;
  updateWeekMenu: (weekStartDate: string, changes: MealChange[]) => void;
  setBabyBirthday: (babyBirthday: string | undefined) => void;
  setMealCountSchedule: (schedule: MealCountSchedule) => void;
  addRecipe: (recipe: Recipe) => void;
  updateRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  addCookedDishes: (cookedDishes: CookedDish[]) => void;
  setCookedLeft: (recipeId: string, left: number) => void;
  groupEntriesAsRecipe: (
    weekStartDate: string,
    date: string,
    mealIndex: number,
    entryIds: string[],
    recipe: Recipe,
  ) => void;
  deleteRecipeGroup: (
    weekStartDate: string,
    date: string,
    mealIndex: number,
    recipeGroupId: string,
  ) => void;
  markBackupSaved: (date: string) => void;
  snoozeBackup: (until: string) => void;
  replaceAllData: (data: AppData) => void;
  getWeekPlan: (weekStartDate: string) => WeekPlan | undefined;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appDataReducer, undefined, loadAppData);

  useEffect(() => {
    saveAppData(state);
  }, [state]);

  const value: AppDataContextValue = {
    data: state,
    addIngredient: (ingredient) => dispatch({ type: 'ADD_INGREDIENT', ingredient }),
    updateIngredient: (ingredient) => dispatch({ type: 'UPDATE_INGREDIENT', ingredient }),
    deleteIngredient: (id) => dispatch({ type: 'DELETE_INGREDIENT', id }),
    addEntry: (weekStartDate, date, mealIndex, entry) =>
      dispatch({ type: 'ADD_ENTRY', weekStartDate, date, mealIndex, entry }),
    addEntries: (weekStartDate, date, mealIndex, entries) =>
      dispatch({ type: 'ADD_ENTRIES', weekStartDate, date, mealIndex, entries }),
    updateEntry: (weekStartDate, date, mealIndex, entry) =>
      dispatch({ type: 'UPDATE_ENTRY', weekStartDate, date, mealIndex, entry }),
    deleteEntry: (weekStartDate, date, mealIndex, entryId) =>
      dispatch({ type: 'DELETE_ENTRY', weekStartDate, date, mealIndex, entryId }),
    updateWeekMenu: (weekStartDate, changes) =>
      dispatch({ type: 'UPDATE_WEEK_MENU', weekStartDate, changes }),
    setBabyBirthday: (babyBirthday) => dispatch({ type: 'SET_BABY_BIRTHDAY', babyBirthday }),
    setMealCountSchedule: (schedule) => dispatch({ type: 'SET_MEAL_COUNT_SCHEDULE', schedule }),
    addRecipe: (recipe) => dispatch({ type: 'ADD_RECIPE', recipe }),
    updateRecipe: (recipe) => dispatch({ type: 'UPDATE_RECIPE', recipe }),
    deleteRecipe: (id) => dispatch({ type: 'DELETE_RECIPE', id }),
    addCookedDishes: (cookedDishes) => dispatch({ type: 'ADD_COOKED_DISHES', cookedDishes }),
    setCookedLeft: (recipeId, left) => dispatch({ type: 'SET_COOKED_LEFT', recipeId, left }),
    groupEntriesAsRecipe: (weekStartDate, date, mealIndex, entryIds, recipe) =>
      dispatch({
        type: 'GROUP_ENTRIES_AS_RECIPE',
        weekStartDate,
        date,
        mealIndex,
        entryIds,
        recipe,
        recipeGroupId: createId(),
      }),
    deleteRecipeGroup: (weekStartDate, date, mealIndex, recipeGroupId) =>
      dispatch({ type: 'DELETE_RECIPE_GROUP', weekStartDate, date, mealIndex, recipeGroupId }),
    markBackupSaved: (date) => dispatch({ type: 'MARK_BACKUP_SAVED', date }),
    snoozeBackup: (until) => dispatch({ type: 'SNOOZE_BACKUP', until }),
    replaceAllData: (data) => dispatch({ type: 'REPLACE_ALL', data }),
    getWeekPlan: (weekStartDate) => state.weekPlans.find((w) => w.weekStartDate === weekStartDate),
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}

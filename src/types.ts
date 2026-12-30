export type FoodCategory = '赤' | '黄' | '緑';

export const FOOD_CATEGORIES: FoodCategory[] = ['赤', '黄', '緑'];

export const FOOD_CATEGORY_LABEL: Record<FoodCategory, string> = {
  赤: '赤(たんぱく質・体を作る)',
  黄: '黄(炭水化物・エネルギー源)',
  緑: '緑(ビタミン・ミネラル・体を整える)',
};

export const FOOD_CATEGORY_NAME: Record<FoodCategory, string> = {
  赤: 'たんぱく質',
  黄: '炭水化物',
  緑: 'ビタミン・ミネラル',
};

export interface Ingredient {
  id: string;
  name: string;
  category: FoodCategory;
  tried?: boolean; // 献立に記録がなくても、食べたことがある
  minAgeMonths?: number; // 推奨開始月齢。未設定なら月齢制限なし
  prohibited?: boolean; // true: minAgeMonths未満は入力不可(禁止食材)。false/未設定は非推奨のみ(入力は可)
}

export interface PlanEntry {
  id: string;
  ingredientId: string; // この回だけのメニューの、名前と区分を持つエントリでは空文字
  grams?: number; // 量を残したいときだけ入力する(未設定可)
  recipeId?: string; // 由来した料理マスタのid(マスタ削除後も保持。表示解決用)
  recipeName?: string; // 料理マスタの削除時に残す料理名(マスタに料理がある間は未設定)
  recipeRole?: RecipeRole; // この回だけのメニュー(recipeIdなし)の区分
  recipeGroupId?: string; // 同じ「料理として追加」操作でまとめて追加されたエントリを束ねるid
  cookedId?: string; // 作った料理(CookedDish)から割り当てたときのid
}

export interface RecipeItem {
  ingredientId: string;
}

// 1食を「ご飯+メイン+スープ+果物・ヨーグルト」と考えたときの料理の区分
export const MEAL_ROLES = ['ご飯', 'メイン', 'スープ', '果物・ヨーグルト'] as const;
export const OTHER_ROLE = 'その他' as const; // つかみ食べ用など、毎食は出さない料理
export type MealRole = (typeof MEAL_ROLES)[number];
export type RecipeRole = MealRole | typeof OTHER_ROLE;

export interface Recipe {
  id: string;
  name: string;
  role?: RecipeRole; // 未設定なら料理名から推定する(getRecipeRole)
  items: RecipeItem[];
}

/** まとめて作った料理。残りは、この料理を割り当てた食事の数を引いて求める */
export interface CookedDish {
  id: string;
  recipeId: string;
  count: number; // 作った食数
  date: string; // 作った日 'YYYY-MM-DD'
}

export interface Meal {
  id: string;
  entries: PlanEntry[];
}

export const MAX_MEALS_PER_DAY = 3;

export const MEAL_LABELS: string[] = ['1食目', '2食目', '3食目'];

export const GRAM_STEP = 5;
export const MIN_GRAMS = 0;
export const MAX_GRAMS = 200;

export interface DayPlan {
  date: string; // 'YYYY-MM-DD'
  meals: Meal[]; // 1〜MAX_MEALS_PER_DAY件、常に先頭から連続
}

export interface WeekPlan {
  weekStartDate: string; // その週の月曜日 'YYYY-MM-DD'
  days: DayPlan[]; // 常に7要素、月〜日
}

export interface MealCountSchedule {
  secondMealStartDate?: string; // 'YYYY-MM-DD'。この日以降は2食目が既定で有効
  thirdMealStartDate?: string; // 'YYYY-MM-DD'。この日以降は3食目が既定で有効
}

export interface AppSettings {
  babyBirthday?: string; // 'YYYY-MM-DD'
  mealCountSchedule?: MealCountSchedule;
  lastBackupDate?: string; // バックアップを最後に保存した日
  backupSnoozedUntil?: string; // この日になるまで、バックアップの知らせを出さない
  presetRecommendationsSeeded?: boolean; // 内部マイグレーション用フラグ(UIには出さない)
  kayuRecipeMigrated?: boolean; // 「米(10倍がゆ)」→食材「米」+料理「10倍がゆ」移行済みフラグ(UIには出さない)
}

export interface AppData {
  ingredients: Ingredient[];
  weekPlans: WeekPlan[];
  settings: AppSettings;
  recipes: Recipe[];
  cookedDishes: CookedDish[];
}

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

英語で考え、応答は日本語で実施すること。
Gitへのアクセスにはghを用いること。

## Project

離乳食週間プランナー — a client-only weekly baby-food (weaning food) planner. Vite + React 19 + TypeScript. No backend; all data lives in the browser's `localStorage`. Deployed to GitHub Pages from `main` via `.github/workflows/deploy.yml`, live at https://Yuta330.github.io/baby-food/. Non-`main` branches get their own preview deploy via `.github/workflows/deploy-dev.yml` (see Commands).

## Commands

```bash
npm run dev         # dev server (http://localhost:5173)
npm run build       # tsc -b (type check) + vite build — this is the only type-check step, there's no separate `tsc --noEmit` script
npm run lint        # oxlint (rules in .oxlintrc.json)
npm run preview     # preview the production build
npm run test        # vitest run
npm run test:watch  # vitest (watch mode)
```

Tests live under `tests/` (not co-located `src/**/*.test.ts`), mirroring `src`'s structure: `tests/context/AppDataContext.test.ts`, `tests/utils/date.test.ts`, `tests/utils/ingredientHistory.test.ts`, `tests/utils/ingredientRecommendation.test.ts`, `tests/utils/mealEntries.test.ts`, `tests/utils/mealSchedule.test.ts`, `tests/utils/recipeInsight.test.ts`, `tests/utils/weekMenu.test.ts`. Coverage is reducer logic + pure utility functions only — no component/UI tests; verify UI changes by driving the app (see the `run-baby-food` skill). Vitest config is embedded in `vite.config.ts`'s `test:` block (`environment: 'node'`, `include: ['tests/**/*.test.ts']`) rather than a separate `vitest.config.ts`. `.github/workflows/ci.yml` runs `lint` → `test` → `build` on every PR and push to `main`.

`vite.config.ts` sets `base: process.env.VITE_BASE ?? '/baby-food/'` for GitHub Pages — required whenever paths/assets are touched, since the app is not served from domain root. `.github/workflows/deploy-dev.yml` deploys any push to a branch other than `main`/`gh-pages` as a preview under `/baby-food/dev/`, building with `VITE_BASE=/baby-food/dev/` and `VITE_STORAGE_KEY_SUFFIX=.dev` so the preview's `localStorage` data (see below) stays isolated from production.

## Architecture

**State**: A single `AppData { ingredients: Ingredient[]; weekPlans: WeekPlan[]; settings: AppSettings; recipes: Recipe[] }` tree lives in React Context + `useReducer` (`src/context/AppDataContext.tsx`). Every mutation goes through the reducer's `Action` union and is auto-persisted to `localStorage` via a `useEffect` on state change, under key `` `babyFoodApp.v2${import.meta.env.VITE_STORAGE_KEY_SUFFIX ?? ''}` `` (see Commands — the suffix isolates the dev-preview deploy's data from production). There's a one-time migration path from the legacy, unsuffixed `babyFoodApp.v1` schema (`migrateLegacyWeekPlans`) — bump the storage key and add a migration function if the schema changes again.

**Data model** (`src/types.ts`): `WeekPlan.days` is always exactly 7 entries (Mon–Sun); each `DayPlan.meals` is 1–`MAX_MEALS_PER_DAY` (3) entries, always contiguous from index 0 (no gaps). Entry-level reducer actions (`ADD_ENTRY`/`UPDATE_ENTRY`/`DELETE_ENTRY`) address meals by **`mealIndex: number`**, not `mealId` — this is deliberate, since a day's meals may not exist in state yet (weeks/days are created lazily via `withWeekPlan`/`createEmptyWeekPlan` the first time they're touched), so there's no stable id to target ahead of creation. Grams are deliberately de-emphasised: `PlanEntry.grams` is optional, only editable in `EntryDialog` (5g-step `GramsStepper`), and never required, totalled or shown on the planner. Data saved by older versions may still carry `Ingredient.defaultGrams`, `RecipeItem.grams` and `PlanEntry.baseGrams`; they are no longer in the types and are ignored.

**食事数の自動決定**: `getDefaultMealCount(date, schedule)` (`src/utils/mealSchedule.ts`) is a pure function that returns 1–3 from `AppSettings.mealCountSchedule`'s `secondMealStartDate`/`thirdMealStartDate` via plain `'YYYY-MM-DD'` string comparison against `date` (a third-meal date alone is enough for 3 meals). `WeekPlannerPage.tsx`/`DayCard.tsx` use it to decide a day's default meal count; the schedule itself is set via `SettingsPage.tsx`, dispatching `SET_MEAL_COUNT_SCHEDULE`.

**料理(レシピ)ベースの登録**: `Recipe { id, name, items: RecipeItem[] }` (`AppData.recipes`) is a separate ingredient-list master, CRUD'd via `ADD_RECIPE`/`UPDATE_RECIPE`/`DELETE_RECIPE` in `src/components/recipes/` (`RecipeMasterPage.tsx`, `RecipeList.tsx`, `RecipeForm.tsx`), seeded from `src/data/presetRecipes.ts`. A meal is entered in `src/components/planner/MealDialog.tsx`: one dialog per meal where recipe/ingredient chips (`src/components/common/ChoiceChip.tsx`) toggle in and out, saving immediately while the dialog stays open, plus "same as the previous day / last week" copies (`copyMealEntries`). Chip order must not depend on the meal being edited, or chips would move under the finger. Adding a recipe dispatches the batch action `ADD_ENTRIES` (still `mealIndex`-addressed, sibling to `ADD_ENTRY`) with one `PlanEntry` per item, all sharing a `recipeGroupId`; each entry keeps `recipeId` (source recipe, for display after master edits/deletes). `DELETE_RECIPE_GROUP` removes the whole group by that id (`RecipeGroupDialog.tsx`). `src/utils/mealEntries.ts::splitMealEntries` separates a meal's entries into recipe groups and individually-added ones for display. The planner is dish-first: `DayCard` shows each group as one dish with its ingredients as a breakdown, and per-dish ingredient edits go through `EntryDialog`'s `group` prop. `GROUP_ENTRIES_AS_RECIPE` turns individually-added entries into a new master recipe plus a group. `DELETE_RECIPE` stamps `PlanEntry.recipeName` onto past entries so the name survives; always resolve names with `resolveRecipeName`. New ingredients can be registered from inside `RecipeForm`; they are saved immediately, not together with the recipe, so callers already see them when the recipe is saved. `IngredientForm` rejects names that match an existing ingredient (`findIngredientByName`). Search/usage/caution logic for the recipe picker is in `src/utils/recipeInsight.ts`.

**1週間の献立の自動配置**: a meal is modelled as one dish per `MEAL_ROLES` (ご飯/メイン/スープ/果物・ヨーグルト); milk is not planned. `Recipe.role` is optional — always read it through `getRecipeRole` (`src/utils/weekMenu.ts`), which falls back to guessing from the name. `WeekMenuDialog.tsx` picks dishes, then edits a `WeekMenu` draft (dish keys per meal) in a table; nothing is stored until 保存, which dispatches one `UPDATE_WEEK_MENU` with only the differences (`getMenuChanges`), so untouched dishes keep their day-specific edits. `arrangeWeekMenu` is deterministic: it fixes balanced counts first, then swaps meals to reduce repeats and fixed pairings. It never fills days before today or roles a meal already has. Fruit and yogurt are always served together, so they count as one dish: `getFruitYogurtSuggestions` offers a 「りんごヨーグルト」-style recipe per fruit, added to the master only when picked. All four roles are expected per meal, but missing ones (`getMissingRoles`) are only flagged and must never block saving. Meals the user marks as not needed (e.g. nursery lunches) are dialog-local state, deliberately not persisted because they differ every week; they are left out of arranging and of the missing flag, but dishes can still be added by hand.

**Dates** are plain `'YYYY-MM-DD'` strings everywhere (state, storage, comparisons), never `Date` objects — string comparison is chronological by construction. All date math goes through `src/utils/date.ts` (`getMonday`, `addDays`, `getWeekDates`, `isDateInWeek`, etc.); avoid introducing `Date`-object comparisons elsewhere.

**"初めて食べた日" (first-tried date) resolution** is centralized in `src/utils/ingredientHistory.ts::getEffectiveFirstTriedDateMap`: manually-set `Ingredient.firstTriedDate` wins; if unset, it falls back to the earliest date the ingredient appears anywhere across `weekPlans` (past or future). This is computed **once per page** (single pass over all weekPlans) and passed down as a `Map<ingredientId, date>` to whatever needs it — don't recompute per-cell/per-row. The three consumer screens (planner, summary, ingredient master) must stay in sync on this logic; `hasNoPastRecord` (same file) drives the "未経験" (never-yet-eaten) badge in the ingredient master.

**Layout**: The planner (`src/components/planner/`) is structured day-major (`DayCard` per day, each owning its own labels) specifically so responsive layout switching (7-column desktop grid ↔ wrapped grid below 1256px ↔ one selected day at a time below 768px) can be done with CSS media queries alone in `PlannerGrid.module.css`, with no JS-based view branching: every `DayCard` is always rendered, and on mobile the CSS hides those without `data-selected`. `NavBar` works the same way — it renders both the desktop header and the mobile bottom tab bar, and CSS shows one of them.

**Backup/restore** (`src/utils/backup.ts` + `src/components/layout/BackupControls.tsx`, shown on the settings screen): downloads/uploads the entire `AppData` as a versioned JSON file (`schemaVersion`/`exportedAt`/`data`). Import fully replaces state (`REPLACE_ALL` action) — no merge.

**Styling**: CSS Modules per component, with shared tokens as CSS custom properties in `src/index.css`. The look follows shadcn/ui (neutral greys, with color reserved for food categories, the はじめて badge and destructive actions) but no UI library is installed. Shared building blocks live in `src/components/common/`: `ui.module.css` (page, card, button, input, badge), `Dialog` (native `<dialog>`; a bottom sheet on mobile — mount it only while open), `ConfirmDialog` (use instead of `window.confirm`), `Toast`, `Segmented`, `CategoryMark`, `Icon`. Food categories are the fixed 3-color group (赤/黄/緑, `src/types.ts`) used consistently for both grouping and highlight styling.

## Conventions

- Commit messages and all user-facing text/UI copy are Japanese; think in English, respond to the user in Japanese (per instruction above).
- When asked to commit/push, split changes into logically-cohesive commits (by feature/concern), not by file count — one commit per feature is fine even if it touches many files, but unrelated concurrent changes should be split into separate commits.

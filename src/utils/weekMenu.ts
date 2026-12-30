import type {
  Ingredient,
  MealCountSchedule,
  MealRole,
  PlanEntry,
  Recipe,
  RecipeRole,
  WeekPlan,
} from '../types';
import { MEAL_ROLES, OTHER_ROLE } from '../types';
import { getWeekDates } from './date';
import { createId } from './id';
import {
  createRecipeEntries,
  resolveRecipeName,
  splitMealEntries,
  type RecipeGroup,
} from './mealEntries';
import { getDefaultMealCount } from './mealSchedule';
import { normalizeText } from './recipeInsight';

const ROLE_PATTERNS: [RecipeRole, RegExp][] = [
  ['スープ', /スープ|汁|ポタージュ|シチュー/],
  ['果物・ヨーグルト', /ヨーグルト|フルーツ|果物/],
  ['ご飯', /飯|ご?はん|粥|かゆ|がゆ|丼|雑炊|おじや|リゾット|おにぎり|うどん|そうめん|パスタ|麺|パン(?!プ)|トースト|^米$/],
];

/** 料理の区分。未設定なら料理名から推定し、わからなければundefined */
export function getRecipeRole(recipe: Pick<Recipe, 'name' | 'role'>): RecipeRole | undefined {
  return recipe.role ?? ROLE_PATTERNS.find(([, pattern]) => pattern.test(recipe.name))?.[0];
}

/** 献立に入れた料理の区分。マスタにない料理は、献立に残した区分か名前から決める */
export function getGroupRole(
  group: RecipeGroup,
  recipeMap: Map<string, Recipe>,
): RecipeRole | undefined {
  return getRecipeRole(
    recipeMap.get(group.recipeId ?? '') ?? {
      name: resolveRecipeName(group, recipeMap),
      role: group.entries.find((e) => e.recipeRole)?.recipeRole,
    },
  );
}

const ROLE_ORDER: RecipeRole[] = [...MEAL_ROLES, OTHER_ROLE];

/** 料理を並べる順。作った料理を先に、その中とそれ以外はご飯・メイン・スープ…の順にする */
export function getDishOrder(isCooked: boolean, role: RecipeRole | undefined): number {
  return (isCooked ? 0 : ROLE_ORDER.length) + ROLE_ORDER.indexOf(role ?? OTHER_ROLE);
}

/** 1食の料理を、getDishOrderの順に並べる */
export function sortGroups(groups: RecipeGroup[], recipeMap: Map<string, Recipe>): RecipeGroup[] {
  const order = (group: RecipeGroup) =>
    getDishOrder(
      group.entries.some((e) => e.cookedId),
      getGroupRole(group, recipeMap),
    );
  return [...groups].sort((a, b) => order(a) - order(b));
}

const FRUIT_PATTERN =
  /りんご|林檎|ばなな|いちご|苺|みかん|おれんじ|ぶどう|葡萄|きうい|めろん|すいか|西瓜|まんごー|べりー|さくらんぼ|ぱいなっぷる|ぷるーん|いちじく|びわ|^(桃|もも|梨|なし|柿|かき)$/;
const isFruit = (i: Ingredient) => i.category === '緑' && FRUIT_PATTERN.test(normalizeText(i.name));
const isYogurt = (i: Ingredient) => i.name.includes('ヨーグルト');

/**
 * 果物とヨーグルトは必ずセットで出すため、食材マスタの果物ごとに「りんごヨーグルト」の形の料理を用意する。
 * 選ばれたときに初めて料理マスタに登録する。同じ果物を使う料理があればそちらを使う。
 */
export function getFruitYogurtSuggestions(ingredients: Ingredient[], recipes: Recipe[]): Recipe[] {
  const yogurt = ingredients.find(isYogurt);
  if (!yogurt) return [];
  const used = new Set(
    recipes
      .filter((r) => getRecipeRole(r) === '果物・ヨーグルト')
      .flatMap((r) => r.items.map((item) => item.ingredientId)),
  );
  return ingredients
    .filter((i) => isFruit(i) && !used.has(i.id))
    .map((i) => ({
      id: `fruit-yogurt-${i.id}`,
      name: `${i.name}ヨーグルト`,
      role: '果物・ヨーグルト',
      items: [{ ingredientId: i.id }, { ingredientId: yogurt.id }],
    }));
}

export interface MealSlot {
  id: string;
  date: string;
  mealIndex: number;
}

/** その週の食事欄を日付・食事の順に並べる */
export function getWeekSlots(
  weekStartDate: string,
  weekPlan: WeekPlan | undefined,
  schedule: MealCountSchedule | undefined,
): MealSlot[] {
  return getWeekDates(weekStartDate).flatMap((date) => {
    const day = weekPlan?.days.find((d) => d.date === date);
    const count = Math.max(day?.meals.length ?? 0, getDefaultMealCount(date, schedule));
    return Array.from({ length: count }, (_, mealIndex) => ({
      id: `${date}/${mealIndex}`,
      date,
      mealIndex,
    }));
  });
}

/**
 * 献立に置く1品を表すキー。'recipe:料理id' | 'food:食材id'(単品) |
 * 'group:recipeGroupId'(この回だけのメニューか、マスタから削除された料理)
 */
export type DishKey = string;
/** 食事(MealSlot.id)ごとの料理の並び。保存するまでの下書き */
export type WeekMenu = Map<string, DishKey[]>;

export const recipeKey = (id: string): DishKey => `recipe:${id}`;
export const foodKey = (id: string): DishKey => `food:${id}`;

function groupByDish(
  entries: PlanEntry[],
  recipeMap: Map<string, Recipe>,
): Map<DishKey, PlanEntry[]> {
  const dishes = new Map<DishKey, PlanEntry[]>();
  const add = (key: DishKey, added: PlanEntry[]) =>
    dishes.set(key, [...(dishes.get(key) ?? []), ...added]);
  const { groups, singles } = splitMealEntries(entries);
  for (const g of groups) {
    const known = g.recipeId !== undefined && recipeMap.has(g.recipeId);
    add(known ? recipeKey(g.recipeId!) : `group:${g.recipeGroupId}`, g.entries);
  }
  for (const e of singles) add(foodKey(e.ingredientId), [e]);
  return dishes;
}

/** 献立に置いた1品の区分。entriesは'group:'の料理を探す範囲。単品の食材も、果物・ヨーグルトや主食とわかるものは区分に数える */
export function getDishRole(
  key: DishKey,
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
  entries: PlanEntry[],
): RecipeRole | undefined {
  const id = key.slice(key.indexOf(':') + 1);
  if (key.startsWith('recipe:')) {
    const recipe = recipeMap.get(id);
    return recipe && getRecipeRole(recipe);
  }
  if (key.startsWith('group:')) {
    const [group] = splitMealEntries(entries.filter((e) => e.recipeGroupId === id)).groups;
    return group && getGroupRole(group, recipeMap);
  }
  const food = key.startsWith('food:') ? ingredientMap.get(id) : undefined;
  if (!food) return undefined;
  return isFruit(food) || isYogurt(food) ? '果物・ヨーグルト' : getRecipeRole({ name: food.name });
}

/**
 * 1食に足りない区分。区分のわからない料理が入っている間は、
 * それがどの区分かわからず誤って「なし」と出すおそれがあるため、空を返す。
 */
export function getMissingRoles(
  keys: DishKey[],
  getRole: (key: DishKey) => RecipeRole | undefined,
): MealRole[] {
  if (keys.some((key) => !key.startsWith('food:') && !getRole(key))) return [];
  const roles = new Set(keys.map(getRole));
  return MEAL_ROLES.filter((role) => !roles.has(role));
}

export function getDishKeys(entries: PlanEntry[], recipeMap: Map<string, Recipe>): DishKey[] {
  return [...groupByDish(entries, recipeMap).keys()];
}

/**
 * 1食の中の、ある区分の料理を次の候補へ切り替える。最後の候補の次は「なし」になる。
 * replaceAllなら同じ区分の料理をすべて入れ替え、そうでなければ1品だけを切り替える。
 */
export function cycleDish(
  keys: DishKey[],
  candidates: DishKey[],
  isInRole: (key: DishKey) => boolean,
  replaceAll: boolean,
): DishKey[] {
  const current = keys.find(isInRole);
  const index = current === undefined ? -1 : candidates.indexOf(current);
  const next = candidates.slice(index + 1).find((key) => !keys.includes(key));
  const rest = keys.filter((key) => (replaceAll ? !isInRole(key) : key !== current));
  return next === undefined ? rest : [...rest, next];
}

export interface MealChange {
  date: string;
  mealIndex: number;
  removedEntryIds: string[];
  addedEntries: PlanEntry[];
}

/** 下書きと今の献立の差分。残す料理には触れず、その日だけの変更を保つ */
export function getMenuChanges(
  slots: MealSlot[],
  menu: WeekMenu,
  getEntries: (slot: MealSlot) => PlanEntry[],
  recipeMap: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
): MealChange[] {
  const createEntries = (key: DishKey): PlanEntry[] => {
    const id = key.slice(key.indexOf(':') + 1);
    if (key.startsWith('food:')) return [{ id: createId(), ingredientId: id }];
    const recipe = recipeMap.get(id);
    return recipe ? createRecipeEntries(recipe, ingredientMap) : [];
  };
  return slots
    .map(({ date, mealIndex, id }) => {
      const current = groupByDish(getEntries({ date, mealIndex, id }), recipeMap);
      const next = menu.get(id) ?? [];
      return {
        date,
        mealIndex,
        removedEntryIds: [...current]
          .filter(([key]) => !next.includes(key))
          .flatMap(([, entries]) => entries.map((e) => e.id)),
        addedEntries: next.filter((key) => !current.has(key)).flatMap(createEntries),
      };
    })
    .filter((c) => c.removedEntryIds.length > 0 || c.addedEntries.length > 0);
}

// 避けたい並びの重み。大きいほど強く避ける
const SAME_AS_PREVIOUS_MEAL = 10;
const SAME_AS_PREVIOUS_DAY = 10; // 前の日の同じ食事
const SAME_DAY = 2;

/** 1つの区分の並びの悪さ */
function getRepeatCost(slots: MealSlot[], dishes: (DishKey | undefined)[]): number {
  let cost = 0;
  for (let i = 0; i < slots.length; i++) {
    if (!dishes[i]) continue;
    // 1日は最大3食なので、直前の5食までに前の日の同じ食事が必ず入る
    for (let j = Math.max(0, i - 5); j < i; j++) {
      if (dishes[i] !== dishes[j]) continue;
      if (j === i - 1) cost += SAME_AS_PREVIOUS_MEAL;
      if (slots[i].date === slots[j].date) cost += SAME_DAY;
      else if (
        slots[i].mealIndex === slots[j].mealIndex &&
        !slots.slice(j + 1, i).some((s) => s.mealIndex === slots[i].mealIndex)
      ) {
        cost += SAME_AS_PREVIOUS_DAY;
      }
    }
  }
  return cost;
}

/** 区分どうしの組み合わせの偏り。同じ組み合わせが何度も出るほど大きい */
function getPairCost(a: (DishKey | undefined)[], b: (DishKey | undefined)[]): number {
  const counts = new Map<string, number>();
  a.forEach((dish, i) => {
    if (!dish || !b[i]) return;
    const pair = `${dish} ${b[i]}`;
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  });
  return [...counts.values()].reduce((sum, n) => sum + n * n, 0);
}

/**
 * 選んだ料理を、区分ごとに1食1品ずつ配置する。その区分がすでに入っている食事には足さない。
 * limitsにある料理は、加える食数をその数までにし、足りない食事は空けておく。
 * 回数の差が最小になるように割り当ててから、2食の入れ替えを繰り返して並びと組み合わせの偏りを減らす。
 * 乱数を使わないので、同じ選び方なら結果も同じになる。
 */
export function arrangeWeekMenu(
  slots: MealSlot[],
  current: WeekMenu,
  picks: ReadonlyMap<MealRole, DishKey[]>,
  getRole: (key: DishKey) => RecipeRole | undefined,
  isOpen: (slot: MealSlot) => boolean,
  limits: ReadonlyMap<DishKey, number> = new Map(),
): WeekMenu {
  const plans = MEAL_ROLES.filter((role) => (picks.get(role)?.length ?? 0) > 0).map((role) => {
    const dishes = slots.map((s) => current.get(s.id)?.find((key) => getRole(key) === role));
    const counts = new Map(picks.get(role)!.map((key) => [key, 0]));
    for (const key of dishes) {
      if (key && counts.has(key)) counts.set(key, counts.get(key)! + 1);
    }
    const rest = new Map(limits);
    const open: number[] = [];
    slots.forEach((slot, i) => {
      if (dishes[i] || !isOpen(slot)) return;
      const usable = [...counts].filter(([key]) => (rest.get(key) ?? 1) > 0);
      if (usable.length === 0) return;
      const [key, count] = usable.reduce((min, item) => (item[1] < min[1] ? item : min));
      dishes[i] = key;
      counts.set(key, count + 1);
      if (rest.has(key)) rest.set(key, rest.get(key)! - 1);
      open.push(i);
    });
    return { dishes, open };
  });

  const getCost = (plan: (typeof plans)[number]) =>
    getRepeatCost(slots, plan.dishes) +
    plans.reduce((sum, p) => (p === plan ? sum : sum + getPairCost(plan.dishes, p.dishes)), 0);

  for (let improved = true; improved; ) {
    improved = false;
    for (const plan of plans) {
      const { dishes, open } = plan;
      let cost = getCost(plan);
      for (const i of open) {
        for (const j of open) {
          if (j <= i || dishes[i] === dishes[j]) continue;
          [dishes[i], dishes[j]] = [dishes[j], dishes[i]];
          const next = getCost(plan);
          if (next < cost) {
            cost = next;
            improved = true;
          } else {
            [dishes[i], dishes[j]] = [dishes[j], dishes[i]];
          }
        }
      }
    }
  }

  return new Map(
    slots.map((slot, i) => {
      const keys = current.get(slot.id) ?? [];
      const added = plans.flatMap(({ dishes }) => dishes[i] ?? []);
      return [slot.id, [...keys, ...added.filter((key) => !keys.includes(key))]];
    }),
  );
}

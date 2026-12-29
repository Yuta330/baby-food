import type { Ingredient, Recipe } from '../../types';
import { getRecipeCautions } from '../../utils/recipeInsight';
import { getShortage, type WeekStock } from '../../utils/stock';
import type { ChoiceNote } from '../common/ChoiceChip';

/** 料理の残り数。servings(その週の献立に入れた食数)に足りなければ、その分を知らせる */
export function getStockNotes(stock: WeekStock | undefined, servings = 0): ChoiceNote[] {
  const shortage = getShortage(stock, servings);
  if (shortage > 0) return [{ text: `残りが${shortage}食分足りません`, tone: 'danger' }];
  return stock && stock.left > 0 ? [{ text: `残り${stock.left}食`, tone: 'info' }] : [];
}

/** 料理の選択肢に添える注意書きと、dateの献立に入れられないかどうか */
export function getRecipeNotes(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  effectiveDates: Map<string, string>,
  ageMonths: number | null,
  date: string,
): { notes: ChoiceNote[]; disabled: boolean } {
  const names = (list: Ingredient[]) => list.map((i) => i.name).join('、');
  const { forbidden, notYetRecommended, firstTime } = getRecipeCautions(
    recipe,
    ingredientMap,
    effectiveDates,
    ageMonths,
    date,
  );
  const isEmpty = !recipe.items.some((item) => ingredientMap.has(item.ingredientId));
  const notes: ChoiceNote[] = [];
  if (isEmpty) notes.push({ text: '食材がすべて削除済み', tone: 'info' });
  if (forbidden.length > 0) notes.push({ text: `禁止: ${names(forbidden)}`, tone: 'danger' });
  if (notYetRecommended.length > 0) {
    notes.push({ text: `まだ早い: ${names(notYetRecommended)}`, tone: 'info' });
  }
  if (firstTime.length > 0) notes.push({ text: `はじめて: ${names(firstTime)}`, tone: 'first' });
  return { notes, disabled: isEmpty || forbidden.length > 0 };
}

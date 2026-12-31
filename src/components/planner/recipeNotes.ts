import type { Ingredient, Recipe } from '../../types';
import { getRecommendationStatus } from '../../utils/ingredientRecommendation';
import { getRecipeCautions } from '../../utils/recipeInsight';
import type { ChoiceNote } from '../common/ChoiceChip';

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

/** 食材を選ぶときに添える注意。はじめて食べるものと、月齢が早いもの */
export function getIngredientNotes(
  ingredient: Ingredient,
  effectiveDates: Map<string, string>,
  ageMonths: number | null,
  date: string,
): ChoiceNote[] {
  const notes: ChoiceNote[] = [];
  const status = getRecommendationStatus(ingredient, ageMonths);
  if (status === 'forbidden') {
    notes.push({ text: `禁止 ${ingredient.minAgeMonths}ヶ月から`, tone: 'danger' });
  } else if (status === 'notYetRecommended') {
    notes.push({ text: `${ingredient.minAgeMonths}ヶ月から`, tone: 'info' });
  }
  const firstDate = effectiveDates.get(ingredient.id);
  if (!firstDate || firstDate >= date) notes.push({ text: '初', tone: 'first' });
  return notes;
}

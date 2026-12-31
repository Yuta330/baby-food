import { describe, expect, it } from 'vitest';
import { matchesIngredientFilter } from '../../src/utils/ingredientFilter';

describe('matchesIngredientFilter', () => {
  it('「すべて」なら常にtrue', () => {
    expect(matchesIngredientFilter('forbidden', true, 'すべて')).toBe(true);
    expect(matchesIngredientFilter('recommended', false, 'すべて')).toBe(true);
  });

  it('「まだ」は食べたことがない食材だけtrue', () => {
    expect(matchesIngredientFilter('recommended', true, 'まだ')).toBe(true);
    expect(matchesIngredientFilter('forbidden', false, 'まだ')).toBe(false);
  });

  it('「月齢が早い」は非推奨と禁止だけtrue', () => {
    expect(matchesIngredientFilter('notYetRecommended', false, '月齢が早い')).toBe(true);
    expect(matchesIngredientFilter('forbidden', true, '月齢が早い')).toBe(true);
    expect(matchesIngredientFilter('recommended', true, '月齢が早い')).toBe(false);
  });
});

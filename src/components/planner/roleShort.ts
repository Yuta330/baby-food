import type { RecipeRole } from '../../types';

/** 狭い欄で使う区分の短い名前 */
export const ROLE_SHORT: Record<RecipeRole, string> = {
  ご飯: 'ご飯',
  メイン: 'メイン',
  スープ: 'スープ',
  '果物・ヨーグルト': '果物',
  その他: 'その他',
};

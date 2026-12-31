import type { RecipeRole } from '../../types';
import { MEAL_ROLES, OTHER_ROLE } from '../../types';
import ui from '../common/ui.module.css';

interface Props {
  label?: string; // 見た目のラベルが別にない場合の読み上げ用
  value: RecipeRole | undefined;
  onChange: (role: RecipeRole) => void;
}

export function RoleSelect({ label, value, onChange }: Props) {
  return (
    <select
      className={ui.input}
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value as RecipeRole)}
    >
      <option value="" disabled>
        種類を選択
      </option>
      {MEAL_ROLES.map((role) => (
        <option key={role}>{role}</option>
      ))}
      <option value={OTHER_ROLE}>その他(毎食は出さない)</option>
    </select>
  );
}

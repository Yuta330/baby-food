import type { ReactNode } from 'react';
import type { Ingredient } from '../../types';
import { FOOD_CATEGORIES, FOOD_CATEGORY_NAME } from '../../types';
import { CategoryPip } from './CategoryMark';
import styles from './ChoiceChip.module.css';
import ui from './ui.module.css';

export interface ChoiceNote {
  text: string;
  tone: 'info' | 'first' | 'danger';
}

const NOTE_CLASS = { info: ui.badge, first: ui.badgeFirst, danger: ui.badgeDanger };

interface ChipProps {
  label: string;
  selected: boolean;
  notes?: ChoiceNote[];
  disabled?: boolean;
  onToggle: () => void;
}

/** タップするたびに入れる・外すが切り替わる選択肢 */
export function ChoiceChip({ label, selected, notes = [], disabled, onToggle }: ChipProps) {
  return (
    <button
      type="button"
      className={styles.chip}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
    >
      {label}
      {notes.map((note) => (
        <span key={note.text} className={`${NOTE_CLASS[note.tone]} ${styles.note}`}>
          {note.text}
        </span>
      ))}
    </button>
  );
}

export function ChoiceChips({ children }: { children: ReactNode }) {
  return <div className={styles.chips}>{children}</div>;
}

interface IngredientChipsProps {
  ingredients: Ingredient[];
  selectedIds: ReadonlySet<string>;
  getNotes?: (ingredient: Ingredient) => ChoiceNote[];
  isDisabled?: (ingredient: Ingredient) => boolean;
  onToggle: (ingredient: Ingredient) => void;
}

/** 食材を食品群ごとに並べた選択肢 */
export function IngredientChips({
  ingredients,
  selectedIds,
  getNotes,
  isDisabled,
  onToggle,
}: IngredientChipsProps) {
  return FOOD_CATEGORIES.map((category) => {
    const items = ingredients.filter((i) => i.category === category);
    if (items.length === 0) return null;
    return (
      <div
        key={category}
        className={styles.group}
        role="group"
        aria-label={FOOD_CATEGORY_NAME[category]}
      >
        <CategoryPip category={category} />
        <ChoiceChips>
          {items.map((ingredient) => (
            <ChoiceChip
              key={ingredient.id}
              label={ingredient.name}
              selected={selectedIds.has(ingredient.id)}
              notes={getNotes?.(ingredient)}
              disabled={!selectedIds.has(ingredient.id) && isDisabled?.(ingredient)}
              onToggle={() => onToggle(ingredient)}
            />
          ))}
        </ChoiceChips>
      </div>
    );
  });
}

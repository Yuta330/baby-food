import { useState, type ReactNode } from 'react';
import type { Ingredient } from '../../types';
import { normalizeText } from '../../utils/recipeInsight';
import { IngredientChips, type ChoiceNote } from './ChoiceChip';
import styles from './IngredientPicker.module.css';
import { SearchInput } from './SearchInput';
import ui from './ui.module.css';

interface Props {
  ingredients: Ingredient[];
  selectedIds: ReadonlySet<string>;
  onChange: (selectedIds: Set<string>) => void;
  getNotes?: (ingredient: Ingredient) => ChoiceNote[];
  isDisabled?: (ingredient: Ingredient) => boolean;
  placeholder?: string;
  renderFooter?: (query: string) => ReactNode; // 候補の下に置くもの。queryは入力中の検索語
  message: string; // 1つも選んでいないときの案内
  error?: string; // 指定時は、選択中の食材の代わりに見せる
}

/** 料理に使う食材を、検索とタップで付け外しする */
export function IngredientPicker({
  ingredients,
  selectedIds,
  onChange,
  getNotes,
  isDisabled,
  placeholder = '食材名で絞り込み',
  renderFooter,
  message,
  error,
}: Props) {
  const [query, setQuery] = useState('');
  const keyword = normalizeText(query);
  const selected = ingredients.filter((i) => selectedIds.has(i.id));

  return (
    <>
      <SearchInput label="食材を検索" placeholder={placeholder} value={query} onChange={setQuery} />
      <div className={styles.choices}>
        <IngredientChips
          ingredients={ingredients.filter((i) => normalizeText(i.name).includes(keyword))}
          selectedIds={selectedIds}
          getNotes={getNotes}
          isDisabled={isDisabled}
          onToggle={({ id }) => {
            const next = new Set(selectedIds);
            if (!next.delete(id)) next.add(id);
            onChange(next);
          }}
        />
        {renderFooter?.(query.trim())}
      </div>
      <p
        className={`${styles.selected} ${error ? ui.error : ''}`}
        data-empty={selected.length === 0 || undefined}
        role={error ? 'alert' : undefined}
      >
        {error ??
          (selected.length > 0 ? `選択中: ${selected.map((i) => i.name).join('、')}` : message)}
      </p>
    </>
  );
}

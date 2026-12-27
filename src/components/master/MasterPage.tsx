import { useState } from 'react';
import { IngredientMasterPage } from '../ingredients/IngredientMasterPage';
import { RecipeMasterPage } from '../recipes/RecipeMasterPage';
import { SearchInput } from '../common/SearchInput';
import { Segmented } from '../common/Segmented';
import styles from '../common/MasterList.module.css';
import ui from '../common/ui.module.css';

const VIEWS = ['料理', '食材'] as const;
type View = (typeof VIEWS)[number];

/** 料理マスタと食材マスタを切り替えて見せる画面 */
export function MasterPage() {
  const [view, setView] = useState<View>('料理');
  const [query, setQuery] = useState(''); // 切り替えても、同じ言葉で両方を探せるように残す
  const [adding, setAdding] = useState(false);
  const Content = view === '料理' ? RecipeMasterPage : IngredientMasterPage;

  return (
    <main className={styles.page} aria-label="料理・食材">
      <div className={styles.header}>
        <div className={styles.views}>
          <Segmented label="表示する一覧" options={VIEWS} value={view} onChange={setView} />
        </div>
        <div className={styles.search}>
          <SearchInput
            label={`${view}を検索`}
            placeholder={view === '料理' ? '料理・食材名' : '食材名'}
            value={query}
            onChange={setQuery}
          />
        </div>
        <button
          type="button"
          className={ui.primary}
          aria-label={`${view}を追加`}
          onClick={() => setAdding(true)}
        >
          追加
        </button>
      </div>
      <Content
        query={query}
        onQueryClear={() => setQuery('')}
        adding={adding}
        onAddClose={() => setAdding(false)}
      />
    </main>
  );
}

import { useState } from 'react';
import { IngredientMasterPage } from '../ingredients/IngredientMasterPage';
import { RecipeMasterPage } from '../recipes/RecipeMasterPage';
import { Segmented } from '../common/Segmented';
import styles from '../common/MasterList.module.css';
import ui from '../common/ui.module.css';

const VIEWS = ['料理', '食材'] as const;
type View = (typeof VIEWS)[number];

/** 料理マスタと食材マスタを切り替えて見せる画面 */
export function MasterPage() {
  const [view, setView] = useState<View>('料理');
  const [adding, setAdding] = useState(false);
  const Content = view === '料理' ? RecipeMasterPage : IngredientMasterPage;

  return (
    <main className={styles.page} aria-label="料理・食材">
      <div className={ui.pageHeader}>
        <div className={styles.views}>
          <Segmented label="表示する一覧" options={VIEWS} value={view} onChange={setView} />
        </div>
        <button type="button" className={ui.primary} onClick={() => setAdding(true)}>
          {view}を追加
        </button>
      </div>
      <Content adding={adding} onAddClose={() => setAdding(false)} />
    </main>
  );
}

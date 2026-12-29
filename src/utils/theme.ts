export const THEMES = ['自動', 'ライト', 'ダーク'] as const;
export type Theme = (typeof THEMES)[number];

// 配色は端末ごとの好みなので、AppData(バックアップの対象)とは別に保存する。
// 読み取って画面に反映する処理は、最初の描画に間に合うようindex.htmlにある
const THEME_KEY = 'babyFoodApp.theme';
const STORED = { ライト: 'light', ダーク: 'dark' } as const;

export function getTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return THEMES.find((t) => t !== '自動' && STORED[t] === stored) ?? '自動';
  } catch {
    return '自動';
  }
}

export function setTheme(theme: Theme): void {
  try {
    if (theme === '自動') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, STORED[theme]);
  } catch {
    // 保存できない環境では端末の設定のままにする
  }
  window.dispatchEvent(new Event('themechange'));
}

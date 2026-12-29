import { useToast } from './Toast';

/** 端末の共有画面で文章を送る。共有画面のないブラウザではコピーする */
export function useShareText(): (text: string) => Promise<void> {
  const toast = useToast();

  return async (text) => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (error) {
        // 送り先を選ばずに閉じたとき
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('献立をコピーしました');
    } catch {
      toast('献立を送れませんでした');
    }
  };
}

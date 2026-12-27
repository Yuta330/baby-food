import { useAppData } from '../../context/AppDataContext';
import { buildBackupFilename, createBackupFile } from '../../utils/backup';
import { toDateKey } from '../../utils/date';
import { useToast } from '../common/Toast';

const REVOKE_DELAY_MS = 60_000;

/** 全データをファイルとしてダウンロードし、保存した日を記録する */
export function useBackupDownload(): () => void {
  const { data, markBackupSaved } = useAppData();
  const toast = useToast();

  return () => {
    const now = new Date();
    const blob = new Blob([JSON.stringify(createBackupFile(data), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildBackupFilename(now);
    a.click();
    // iOSのSafariは確認画面のあとで読み込むため、すぐに破棄すると保存に失敗しうる
    window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    // ブラウザからは保存の完了を知れないため、ダウンロードを始めた日を保存した日とみなす
    markBackupSaved(toDateKey(now));
    toast('バックアップをダウンロードしました');
  };
}

import { useRef, useState, type ChangeEvent } from 'react';
import type { AppData } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { parseBackupFile } from '../../utils/backup';
import { formatYmd } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import { useBackupDownload } from './useBackupDownload';
import styles from './BackupControls.module.css';
import ui from '../common/ui.module.css';

export function BackupControls() {
  const { data, replaceAllData } = useAppData();
  const toast = useToast();
  const download = useBackupDownload();
  const { lastBackupDate } = data.settings;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const [error, setError] = useState('');

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    try {
      setPending(parseBackupFile(await file.text()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました。');
    }
  };

  return (
    <div className={styles.controls}>
      <p className={styles.last}>
        最後に保存した日: {lastBackupDate ? formatYmd(lastBackupDate) : 'まだ保存していません'}
      </p>
      <button type="button" className={ui.button} onClick={download}>
        ファイルに保存
      </button>
      <button type="button" className={ui.button} onClick={() => fileInputRef.current?.click()}>
        ファイルから復元
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={handleFileSelected}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {pending && (
        <ConfirmDialog
          title="バックアップから復元しますか?"
          description="いまのデータはすべて上書きされ、元に戻せません。"
          confirmLabel="復元する"
          onConfirm={() => {
            replaceAllData(pending);
            toast('バックアップから復元しました');
          }}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}

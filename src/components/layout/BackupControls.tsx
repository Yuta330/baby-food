import { useRef, useState, type ChangeEvent } from 'react';
import type { AppData } from '../../types';
import { useAppData } from '../../context/AppDataContext';
import { buildBackupFilename, createBackupFile, parseBackupFile } from '../../utils/backup';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import styles from './BackupControls.module.css';
import ui from '../common/ui.module.css';

export function BackupControls() {
  const { data, replaceAllData } = useAppData();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const [error, setError] = useState('');

  const handleDownload = () => {
    const file = createBackupFile(data);
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildBackupFilename(new Date());
    a.click();
    URL.revokeObjectURL(url);
  };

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
      <button type="button" className={ui.button} onClick={handleDownload}>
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

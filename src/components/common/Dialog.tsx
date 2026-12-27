import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import styles from './Dialog.module.css';
import ui from './ui.module.css';

interface Props {
  title: string;
  description?: string;
  onClose: () => void;
  keepOnBackdrop?: boolean; // 保存前の内容を、外側の押し間違いで失わせたくないとき
  children: ReactNode;
}

/** 表示したい間だけマウントして使うモーダル。スマホ幅では画面下から出るシートになる */
export function Dialog({ title, description, onClose, keepOnBackdrop, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // DOMから外れる前にclose()しないと、開く前にフォーカスしていた要素へ戻らない。
  // 通常のuseEffectのクリーンアップでは間に合わないためuseLayoutEffectを使う。
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog).focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !keepOnBackdrop) onClose();
      }}
    >
      <div className={styles.body}>
        <div className={styles.header}>
          <div className={styles.heading}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description && <p className={styles.description}>{description}</p>}
          </div>
          <button
            type="button"
            className={`${ui.iconButton} ${ui.ghost} ${styles.close}`}
            aria-label="閉じる"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}

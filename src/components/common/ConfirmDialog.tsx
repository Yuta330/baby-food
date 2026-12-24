import { Dialog, DialogFooter } from './Dialog';
import ui from './ui.module.css';

interface Props {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose }: Props) {
  return (
    <Dialog title={title} description={description} onClose={onClose}>
      <DialogFooter>
        <button type="button" className={ui.button} onClick={onClose}>
          キャンセル
        </button>
        <button
          type="button"
          className={ui.primary}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </DialogFooter>
    </Dialog>
  );
}

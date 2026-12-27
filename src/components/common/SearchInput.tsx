import { useRef } from 'react';
import { Icon } from './Icon';
import styles from './SearchInput.module.css';
import ui from './ui.module.css';

interface Props {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

/** 消去ボタン付きの検索欄。iOSのSafariには標準の消去ボタンが出ないため、自前で用意する */
export function SearchInput({ label, placeholder, value, onChange }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div className={styles.search}>
      <input
        ref={ref}
        type="search"
        className={ui.input}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // 絞り込みの確定で、外側のフォームを保存してしまわないようにする
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
      {value && (
        <button
          type="button"
          className={styles.clear}
          aria-label="検索を消去"
          onClick={() => {
            onChange('');
            ref.current?.focus(); // 続けて別の言葉を打てるようにする
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

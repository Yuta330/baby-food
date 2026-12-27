import styles from './Segmented.module.css';

interface Props<T extends string> {
  label: string;
  options: readonly T[];
  value: T | undefined; // undefinedは未選択
  onChange: (value: T) => void;
  getLabel?: (value: T) => string; // 狭い欄で短い名前を出すとき
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  getLabel = (option) => option,
}: Props<T>) {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={styles.item}
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {getLabel(option)}
        </button>
      ))}
    </div>
  );
}

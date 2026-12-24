import { GRAM_STEP, MAX_GRAMS, MIN_GRAMS } from '../../types';
import { Icon } from './Icon';
import styles from './GramsStepper.module.css';
import ui from './ui.module.css';

interface Props {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  max?: number;
  placeholder?: string;
}

/** ±5gのボタンに加えて、数値を直接入力できる。空欄はundefined(未設定) */
export function GramsStepper({
  label,
  value,
  onChange,
  max = MAX_GRAMS,
  placeholder = '未設定',
}: Props) {
  const clamp = (n: number) => Math.min(max, Math.max(MIN_GRAMS, n));

  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={ui.iconButton}
        onClick={() => value !== undefined && onChange(clamp(value - GRAM_STEP))}
        disabled={value === undefined || value <= MIN_GRAMS}
        aria-label="減らす"
      >
        <Icon name="minus" />
      </button>
      <span className={styles.value}>
        <input
          type="number"
          inputMode="numeric"
          min={MIN_GRAMS}
          max={max}
          step={1}
          aria-label={`${label}(g)`}
          placeholder={placeholder}
          value={value ?? ''}
          onChange={(e) =>
            onChange(e.target.value === '' ? undefined : clamp(Math.round(Number(e.target.value))))
          }
        />
        g
      </span>
      <button
        type="button"
        className={ui.iconButton}
        onClick={() => onChange(clamp((value ?? 0) + GRAM_STEP))}
        disabled={value !== undefined && value >= max}
        aria-label="増やす"
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

import type { InputProps } from '@/types/Input.type';
import { useId } from "react";
import styles from "./Input.module.scss";

export function Input({ label, error, hint, id, ...props }: InputProps) {
  const generated = useId();
  const inputId = id || generated;
  const description = error || hint;
  return (
    <div className={styles["input"]}>
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={description ? `${inputId}-description` : undefined}
        {...props}
      />
      {description && (
        <span
          id={`${inputId}-description`}
          className={error ? styles["input--error"] : styles["input__hint"]}
        >
          {description}
        </span>
      )}
    </div>
  );
}

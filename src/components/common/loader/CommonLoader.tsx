import type { CommonLoaderProps } from '@/types/CommonLoader.type';
import styles from "./CommonLoader.module.scss";


export function CommonLoader({
  size = "section",
  message = "Loading...",
}: CommonLoaderProps) {
  const className = `${styles["common-loader"]} ${styles[`common-loader--${size}`]}`;

  return (
    <span className={className} role="status" aria-live="polite">
      <span className={styles["common-loader__animation"]} aria-hidden="true">
        <span className={styles["common-loader__outer"]} />
        <span className={styles["common-loader__inner"]} />
      </span>
      <span className={styles["common-loader__message"]}>{message}</span>
    </span>
  );
}

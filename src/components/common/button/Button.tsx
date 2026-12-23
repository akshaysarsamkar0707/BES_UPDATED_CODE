import type { ButtonProps } from '@/types/Button.type';
import styles from './Button.module.scss';
export function Button({ variant = 'primary', loading, disabled, children, className = '', ...props }: ButtonProps) { return <button className={`${styles["button"]} ${styles[`button--${variant}`]} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>{loading ? 'Please wait...' : children}</button>; }

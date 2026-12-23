import type { CheckboxProps } from '@/types/Checkbox.type';
import { useId } from 'react';
import styles from './Checkbox.module.scss';
export function Checkbox({ label, id, ...props }: CheckboxProps) { const generated = useId(); return <label className={styles["checkbox"]}><input id={id || generated} type="checkbox" {...props}/><span>{label}</span></label>; }

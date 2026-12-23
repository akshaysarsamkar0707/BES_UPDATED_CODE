import type { CardProps } from '@/types/Card.type';
import styles from './Card.module.scss';
export function Card({ title, children, className = '', ...props }: CardProps) { return <div className={`${styles["card"]} ${className}`} {...props}>{title && <h2>{title}</h2>}{children}</div>; }

import type { EmptyStateProps } from '@/types/EmptyState.type';
import { Sparkles } from '@/constants/Icons';
import styles from './EmptyState.module.scss';
export function EmptyState({ title, description }: EmptyStateProps) { return <div className={styles["empty-state"]}><span className={styles["empty-state__icon"]}><Sparkles size={20}/></span><h3>{title}</h3><p>{description}</p></div>; }

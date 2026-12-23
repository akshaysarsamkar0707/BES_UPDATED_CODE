import type { SkeletonProps } from '@/types/Skeleton.type';
import styles from './Skeleton.module.scss';
export function Skeleton({ width = '100%', height = '1rem', className = '' }: SkeletonProps) { return <span aria-hidden="true" className={`${styles["skeleton"]} ${className}`} style={{ width, height }}/>; }

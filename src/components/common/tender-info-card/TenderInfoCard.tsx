import type { TenderInfoCardProps } from '@/types/TenderInfoCard.type';
import { Card } from '../card/Card';
import { Button } from '../button/Button';
import styles from './TenderInfoCard.module.scss';
export function TenderInfoCard({ title, tenderCode, items, biddersCount = 0, actionLabel = 'Bidders', icon, className, onBiddersClick }: TenderInfoCardProps) { return <Card className={className}><div className={styles["tender-info-card"]}>{icon && <span aria-hidden="true">{icon}</span>}<div><h3>{title}</h3><small>{tenderCode}</small></div></div><dl className={styles["tender-info-card__list"]}>{items.map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{item.value ?? '-'}</dd></div>)}</dl><Button type="button" variant="secondary" onClick={onBiddersClick}>{biddersCount} {actionLabel}</Button></Card>; }

export type { TenderInfoItem } from '@/types/TenderInfoCard.type';

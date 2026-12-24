import { Skeleton } from '@/components/common/skeleton/Skeleton';
import styles from './UpcomingSkeleton.module.scss';

export function UpcomingSkeleton() {
  return <section className={styles['upcoming-skeleton']} role="status" aria-label="Loading upcoming tender openings">
    <h2 className={styles['upcoming-skeleton__title']}>Tender Opening Date In Next Week</h2>
    <div className={styles['upcoming-skeleton__header']}><span>Tender</span><span>Date</span></div>
    <div className={styles['upcoming-skeleton__list']} aria-hidden="true">{[1, 2, 3].map((item) => <div className={styles['upcoming-skeleton__row']} key={item}><div className={styles['upcoming-skeleton__details']}><Skeleton width="min(100%, 220px)" height="12px"/><Skeleton width="min(100%, 132px)" height="10px"/></div><Skeleton width="76px" height="10px"/></div>)}</div>
  </section>;
}

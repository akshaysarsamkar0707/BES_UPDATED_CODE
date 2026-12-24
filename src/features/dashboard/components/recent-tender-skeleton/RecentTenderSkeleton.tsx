import { Skeleton } from '@/components/common/skeleton/Skeleton';
import styles from './RecentTenderSkeleton.module.scss';

export function RecentTenderSkeleton() {
  return <>
    <span className={styles['recent-tender-skeleton__status']} role="status">Loading recent tenders...</span>
    {[1, 2, 3, 4].map((item) => <article className={styles['recent-tender-skeleton']} aria-hidden="true" key={item}>
      <div className={styles['recent-tender-skeleton__heading']}><Skeleton width="60%" height="12px"/><Skeleton width="42%" height="10px"/></div>
      <div className={styles['recent-tender-skeleton__details']}><div><Skeleton width="56px" height="9px"/><Skeleton width="82px" height="10px"/></div><Skeleton width="42px" height="35px"/></div>
      <div className={styles['recent-tender-skeleton__metrics']}><div><Skeleton width="48px" height="9px"/><Skeleton width="34px" height="9px"/></div><div><Skeleton width="48px" height="9px"/><Skeleton width="34px" height="9px"/></div><div><Skeleton width="48px" height="9px"/><Skeleton height="6px"/><Skeleton width="48px" height="8px"/></div></div>
      <div className={styles['recent-tender-skeleton__footer']}><Skeleton width="118px" height="9px"/><Skeleton width="18px" height="18px"/></div>
    </article>)}
  </>;
}

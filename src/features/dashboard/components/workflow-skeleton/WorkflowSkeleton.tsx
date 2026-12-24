import { Skeleton } from '@/components/common/skeleton/Skeleton';
import styles from './WorkflowSkeleton.module.scss';

export function WorkflowSkeleton() {
  return <section className={styles['workflow-skeleton']} role="status" aria-label="Loading current workflow">
    <h2 className={styles['workflow-skeleton__title']}>Continue Where You Left Off !</h2>
    <div className={styles['workflow-skeleton__content']} aria-hidden="true">
      <div className={styles['workflow-skeleton__heading']}><Skeleton width="min(100%, 240px)" height="14px"/><Skeleton width="132px" height="10px"/></div>
      <div className={styles['workflow-skeleton__details']}>{[1, 2, 3].map((item) => <div key={item}><Skeleton width="50px" height="9px"/><Skeleton width="74px" height="10px"/></div>)}<Skeleton width="44px" height="46px"/></div>
      <div className={styles['workflow-skeleton__steps']}>{[1, 2, 3, 4].map((item) => <div key={item}><Skeleton width="19px" height="19px"/><Skeleton width="56px" height="9px"/></div>)}</div>
    </div>
    <div className={styles['workflow-skeleton__footer']} aria-hidden="true"><Skeleton width="136px" height="10px"/><Skeleton width="18px" height="18px"/></div>
  </section>;
}

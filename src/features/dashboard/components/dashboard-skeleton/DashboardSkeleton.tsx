import { Skeleton } from '@/components/common/skeleton/Skeleton';
import { Summary } from '../summary/Summary';
import { WorkflowSkeleton } from '../workflow-skeleton/WorkflowSkeleton';
import { UpcomingSkeleton } from '../upcoming-skeleton/UpcomingSkeleton';
import { RecentTenderSkeleton } from '../recent-tender-skeleton/RecentTenderSkeleton';
import styles from './DashboardSkeleton.module.scss';

const LOADING_STATE = { data: null, loading: true, error: '', message: '' };

export function DashboardSkeleton() {
  return <div className={styles['dashboard-skeleton']} aria-busy="true">
    <header className={styles['dashboard-skeleton__header']} aria-label="Loading dashboard">
      <div className={styles['dashboard-skeleton__heading']} aria-hidden="true"><Skeleton width="180px" height="18px"/><Skeleton width="min(100%, 440px)" height="14px"/></div>
      <Skeleton width="126px" height="32px"/>
    </header>
    <Summary state={LOADING_STATE}/>
    <div className={styles['dashboard-skeleton__grid']}><WorkflowSkeleton/><UpcomingSkeleton/></div>
    <section className={styles['dashboard-skeleton__recent']} aria-labelledby="dashboard-skeleton-recent-title">
      <h2 id="dashboard-skeleton-recent-title">Recent Tenders</h2>
      <div className={styles['dashboard-skeleton__recent-grid']}><RecentTenderSkeleton/></div>
    </section>
  </div>;
}

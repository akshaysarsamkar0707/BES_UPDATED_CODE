import type { SummaryProps } from '../../types/dashboard.types';
import { Skeleton } from '@/components/common/skeleton/Skeleton';
import activeIcon from '@/assets/images/svg/active-bid.svg';
import progressIcon from '@/assets/images/svg/in-progress-bids.svg';
import pendingIcon from '@/assets/images/svg/pending-bids.svg';
import completedIcon from '@/assets/images/svg/completed-bids.svg';
import styles from './Summary.module.scss';

export function Summary({ state }: SummaryProps) {
  const items = [
    { title: 'Active Tenders', value: state.data?.activeBidCount, icon: activeIcon },
    { title: 'In Progress Tenders', value: state.data?.inProgressBidCount, icon: progressIcon },
    { title: 'Pending Tenders', value: state.data?.pendingBidCount, icon: pendingIcon },
    { title: 'Completed Tenders', value: state.data?.completedBidCount, icon: completedIcon },
  ];
  return <section className={styles["summary"]} aria-label="Bid summary">
    {state.error && <p role="alert">{state.error}</p>}
    {items.map((item) => <article key={item.title} className={styles["summary__summary-card"]}><div className={styles["summary__card-content"]}>
      <img className={styles["summary__card-icon"]} src={item.icon} alt=""/><span className={styles["summary__card-title"]}>{item.title}</span>
      <strong className={styles["summary__card-value"]}>{state.loading ? <Skeleton width="40px" height="20px"/> : item.value ?? '?'}</strong>
    </div></article>)}
  </section>;
}

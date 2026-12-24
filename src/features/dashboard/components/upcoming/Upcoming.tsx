import type { UpcomingProps } from '../../types/dashboard.types';
import { UpcomingSkeleton } from '../upcoming-skeleton/UpcomingSkeleton';
import styles from './Upcoming.module.scss';
function formatDate(value: string) {
  const match = /^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  const date = match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] || 0), Number(match[5] || 0), Number(match[6] || 0)) : new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:true }).format(date);
}
export function Upcoming({ state }: UpcomingProps) {
  if (state.loading) return <UpcomingSkeleton />;
  return <section className={styles["upcoming"]}><h2 className={styles["upcoming__card-title"]}>Tender Opening Date In Next Week</h2><div className={styles["upcoming__table-header"]}><span>Tender</span><span>Date</span></div><div className={styles["upcoming__deadline-list"]}>
    {state.error ? <span className={styles["upcoming__empty-text"]} role="alert">{state.error}</span> : state.data?.length ? state.data.map((bid) => <div className={styles["upcoming__deadline-row"]} key={bid.tenderId}><div className={styles["upcoming__bid-info"]}><span className={styles["upcoming__bid-name"]}>{bid.tenderTitle}</span><span className={styles["upcoming__bid-code"]}>{bid.bidNumber}</span></div><span className={styles["upcoming__date-text"]}><span aria-hidden="true">&#9679;</span>{formatDate(bid.bidOpeningDate)}</span></div>) : <span className={styles["upcoming__empty-text"]}>{state.message?.replace(/bid closures/gi, 'bid openings') || 'No upcoming tender openings found'}</span>}
  </div></section>;
}

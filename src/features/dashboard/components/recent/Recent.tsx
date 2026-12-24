import { useNavigate } from 'react-router-dom';
import { RecentTenderSkeleton } from '../recent-tender-skeleton/RecentTenderSkeleton';
import { Progress } from '@/components/common/progress/Progress';
import { BidStatusBadge } from '@/components/common/bid-status-badge/BidStatusBadge';
import forwardIcon from '@/assets/images/svg/forward-icon.svg';
import type { RecentBid, RecentProps } from '../../types/dashboard.types';
import { recentReviewPath } from '../../utils/dashboard.utils';
import styles from './Recent.module.scss';
function submission(bid: RecentBid) {
  if (bid.status === 'CLOSED') return { progress:100, subText:'Closed' };
  if (!bid.bidEndDate) return { progress:0, subText:'NA' };
  const normalized = bid.bidEndDate.replace(/^(\d{2})-(\d{2})-(\d{4})/, '$3-$2-$1').replace(' ', 'T');
  const end = new Date(normalized);
  if (Number.isNaN(end.getTime())) return { progress:0, subText:'NA' };
  const remaining = end.getTime() - Date.now();
  if (remaining <= 0) return { progress:100, subText:'Deadline passed' };
  const days = Math.ceil(remaining / 86400000);
  return { progress:Math.min(99, Math.max(0, Math.round((1 - remaining / (7 * 86400000)) * 100))), subText: days === 1 ? '1 Day Left' : `${days} Days Left` };
}
export function Recent({ state }: RecentProps) {
  const navigate = useNavigate();
  function openReview(bid: RecentBid) { navigate(recentReviewPath(bid.tenderDocumentId, bid.extractedDocumentId)); }
  return <section className={styles["recent"]} aria-labelledby="recent-bids-title"><h2 className={styles["recent__section-title"]} id="recent-bids-title">Recent Tenders</h2><div className={styles["recent__bid-list"]}>
    {state.loading ? <RecentTenderSkeleton/> : state.error ? <span className={styles["recent__empty-text"]} role="alert">{state.error}</span> : !state.data?.length ? <span className={styles["recent__empty-text"]}>{state.message || 'No recent bids found.'}</span> : state.data.slice(0,4).map((bid) => <article className={styles["recent__bid-card"]} key={bid.tenderDocumentId} role="button" tabIndex={0} aria-label={`Open bid review for ${bid.organisation}`} onClick={() => openReview(bid)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openReview(bid); } }}>
      {(bid.status === 'ACTIVE' || bid.status === 'CLOSED') && <BidStatusBadge status={bid.status === 'ACTIVE' ? 'Active' : 'Closed'} className={styles["recent__card-status-badge"]}/>}
      <div className={styles["recent__card-header"]}><div className={styles["recent__title-group"]}><span className={styles["recent__bid-name"]}>{bid.organisation}</span><span className={styles["recent__bid-code"]}>{bid.bidNumber}</span></div></div>
      <div className={styles["recent__bid-details"]}><div className={styles["recent__detail-item"]}><span className={styles["recent__detail-label"]}>Department</span><strong>{bid.department || 'NA'}</strong></div><div className={`${styles["recent__detail-item"]} ${styles["recent__bidder-item"]}`}><span className={styles["recent__detail-label"]}>Bid</span><button className={styles["recent__bidder-badge"]} type="button" onClick={(event) => { event.stopPropagation(); navigate(`/bidder-main?tenderDocumentId=${encodeURIComponent(String(bid.tenderDocumentId))}`); }}><span>{bid.vendorCount}</span><small>Bid</small></button></div></div>
      <div className={styles["recent__progress-grid"]}><div className={styles["recent__metric-item"]}><span className={styles["recent__metric-label"]}>AI Analysis</span><strong className={styles["recent__metric-value"]}>{bid.vendorDocAIAnalysisCount}/{bid.vendorCount}</strong></div><div className={styles["recent__metric-item"]}><span className={styles["recent__metric-label"]}>PQ Scrutiny</span><strong className={styles["recent__metric-value"]}>{bid.vendorCompletedPQSrutinyCount}/{bid.vendorCount}</strong></div><Progress label="Submission" value="" status="warning" {...submission(bid)}/></div>
      <div className={styles["recent__card-footer"]}><span className={styles["recent__updated-text"]}><strong>Last Updated</strong> {bid.upadatedDate || 'NA'}</span><button className={styles["recent__open-button"]} type="button" onClick={(event) => { event.stopPropagation(); openReview(bid); }} aria-label={`Open ${bid.organisation}`}><img src={forwardIcon} alt=""/></button></div>
    </article>)}
  </div></section>;
}

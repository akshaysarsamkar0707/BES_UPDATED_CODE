import { useNavigate } from 'react-router-dom';
import { Stepper } from '@/components/common/stepper/Stepper';
import { WorkflowSkeleton } from '../workflow-skeleton/WorkflowSkeleton';
import type { LatestActivity, WorkflowProps } from '../../types/dashboard.types';
import styles from './Workflow.module.scss';
const STEPS = ['Tender Analyzed', 'Bid Analysis', 'PQ Scrutiny', 'Closing'].map((label) => ({ label }));
function workflowPath(activity: LatestActivity): string {
  const params = new URLSearchParams({ tenderDocumentId: String(activity.tenderDocumentId) });
  if (activity.vendorDocumentId) params.set('vendorDocumentId', String(activity.vendorDocumentId));
  if ((activity.latestActivity === 'TENDER_UPLOAD' || activity.latestActivity === 'BID_ANALYZED') && activity.extractedDataId) params.set('extractedDocumentId', String(activity.extractedDataId));
  const path = activity.latestActivity === 'TENDER_UPLOAD' || activity.latestActivity === 'BID_ANALYZED' ? '/bid-review' : activity.latestActivity === 'MANUAL_PQ_SCRUTINY' && activity.vendorDocumentId ? '/bidder-document-scrutiny' : activity.latestActivity === 'MANUAL_CRITERIA_MAPPING' && activity.vendorDocumentId ? '/mapping-criteria' : activity.latestActivity === 'BID_CLOSING' ? '/compare-sheet' : '/bidder-main';
  return `${path}?${params}`;
}
function status(value?: string | null) { return value ? value.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : 'Pending'; }
export function Workflow({ state }: WorkflowProps) {
  const navigate = useNavigate();
  if (state.loading) return <WorkflowSkeleton />;
  const activity = state.data;
  const stage = activity?.bidderProcessingStage;
  const numericStage = stage === null || stage === undefined || stage === '' ? NaN : Number(stage);
  const fallback = activity?.latestActivity === 'BID_CLOSING' ? 3 : ['VENDOR_UPLOAD', 'MANUAL_PQ_SCRUTINY', 'MANUAL_CRITERIA_MAPPING', 'FINAL_BIDDER_DECISION'].includes(activity?.latestActivity || '') ? 2 : activity?.latestActivity === 'BIDDER_ANALYSIS' ? 1 : 0;
  const activeStep = Number.isFinite(numericStage) ? numericStage : fallback;
  const values = [
    { label: 'Department', value: activity?.buyerDepartment || 'NA' },
    { label: 'AI Status', value: status(activity?.aiStatus), state: activity?.aiStatus },
    { label: 'PQ Scrutiny', value: status(activity?.vendorPqScrutinyStatus), state: activity?.vendorPqScrutinyStatus },
  ];
  return <section className={styles["workflow"]}><div className={styles["workflow__workflow-content"]}>
    <h2 className={styles["workflow__card-title"]}>Continue Where You Left Off !</h2>
    {state.error ? <p role="alert">{state.error}</p> : !state.loading && !activity ? <p>No recent activity found.</p> : <div className={styles["workflow__bid-panel"]}>
      <div className={styles["workflow__bid-header"]}><div className={styles["workflow__bid-title-group"]}><span className={styles["workflow__bid-title"]}>{activity?.buyerOrganisation || 'NA'}</span><span className={styles["workflow__bid-code"]}>{activity?.bidNumber || 'NA'}</span></div></div>
      <div className={styles["workflow__status-grid"]}>{values.map((item) => <div className={styles["workflow__status-item"]} key={item.label}><span className={styles["workflow__status-label"]}>{item.label}</span><span className={styles["workflow__status-value"]}>{item.state !== undefined && <span className={`${styles["workflow__status-dot"]} ${item.state === 'COMPLETED' ? styles["workflow--status-complete"] : styles["workflow--status-progress"]}`} aria-hidden="true"/>}{item.value}</span></div>)}<span className={styles["workflow__status-badge"]}><strong>{String(activity?.totalBidderCount ?? 0).padStart(2, '0')}</strong><span>Bidders</span></span></div>
      <Stepper steps={STEPS} activeStep={activeStep} completed={Number.isFinite(numericStage) ? numericStage >= STEPS.length : fallback === STEPS.length - 1} className={styles["workflow__workflow-stepper"]}/>
      <div className={styles["workflow__card-footer"]}><span className={styles["workflow__updated-text"]}><strong>Last Updated</strong> {activity?.lastUpdated || 'NA'}</span><button type="button" className={styles["workflow__open-button"]} aria-label="Open bid workflow" disabled={!activity?.tenderDocumentId} onClick={() => { if (activity) navigate(workflowPath(activity)); }}>?</button></div>
    </div>}
  </div></section>;
}

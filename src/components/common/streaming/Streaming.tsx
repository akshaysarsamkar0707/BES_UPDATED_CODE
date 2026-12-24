import type { StreamingProps } from '@/types/Streaming.type';
import { Stepper } from '../stepper/Stepper';
import completeIcon from '@/assets/images/svg/bid-completed-icon.svg';
import styles from './Streaming.module.scss';
const STEPS = ['Tender Analysis', 'Bid Analysis', 'PQ Scrutiny', 'Closing'].map((label) => ({ label }));
const HIDDEN = ['tenderDocumentId', 'exreactedDocumentId', 'extractedDocumentId', 'Processing completed'];
export function Streaming({ title = 'New Evaluation', steps = STEPS, activeStep = 0, completed, heading = 'Analyzing Tenders Document', description = 'Please wait while AI extracts Tender details and identifies the required bid documents.', successTitle = 'Tender Successfully Analyzed', continueLabel = 'Continue To Tender Review', status = '', message, events = [], error, isComplete, continueLoading, className = '', onContinue }: StreamingProps) {
  const visible = (events.length ? events : message ? [{ status, progress: 0, message }] : []).filter((item) => !HIDDEN.includes(item.message.trim()));
  return <section className={`${styles["streaming"]} ${className}`} aria-label={title}><Stepper steps={steps} activeStep={activeStep} completed={completed} className={styles["streaming__stepper"]}/><div className={styles["streaming__status-content"]}><div className={styles["streaming__copy"]}><h3>{heading}</h3><p>{description}</p></div>
    {visible.length > 0 && <ul className={styles["streaming__task-list"]} aria-label="Analysis progress">{visible.map((item, index) => { const current = !isComplete && !error && index === visible.length - 1; return <li className={`${styles["streaming__task-item"]} ${current ? styles["streaming__task-item-current"] : ''}`} key={`${item.progress}-${item.message}`}><span className={`${styles["streaming__task-icon"]} ${current ? styles["streaming__task-icon-loading"] : ''}`} aria-hidden="true">{current ? '?' : '?'}</span><span className={styles["streaming__task-message"]}>{item.message}</span></li>; })}</ul>}
    {error && <p className={styles["streaming__error-message"]} role="alert">{error}</p>}{isComplete && !error && <div className={styles["streaming__success-row"]}><img src={completeIcon} alt="" className={styles["streaming__success-badge"]}/><strong>{successTitle}</strong></div>}
  </div><button type="button" className={styles["streaming__continue-button"]} disabled={!isComplete || !!error || continueLoading} onClick={onContinue}>{continueLoading ? 'Please wait...' : continueLabel}</button></section>;
}

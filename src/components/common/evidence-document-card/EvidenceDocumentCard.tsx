import type { EvidenceDocumentCardProps } from '@/types/EvidenceDocumentCard.type';
import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import styles from './EvidenceDocumentCard.module.scss';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export function EvidenceDocumentCard({ document, index, isSelected, className = '', onSelect }: EvidenceDocumentCardProps) { const [failedUrl, setFailedUrl] = useState<string>(); const preview = document.previewUrl; const failed = !!preview && failedUrl === preview; return <button type="button" className={`${styles["evidence-document-card"]} ${isSelected ? styles["evidence-document-card--selected"] : ''} ${className}`} aria-label={`Open ${document.name}`} onClick={() => onSelect?.(document)}><span className={styles["evidence-document-card__preview"]}>{document.status && <span className={styles["evidence-document-card__status"]}>{document.status}</span>}{document.previewLoading ? 'Loading...' : !preview || document.previewError || failed ? 'Preview unavailable' : document.contentType === 'application/pdf' ? <Document file={preview} loading="Loading..." error="Preview unavailable" onLoadError={() => setFailedUrl(preview)}><Page pageNumber={1} width={140} renderTextLayer={false} renderAnnotationLayer={false}/></Document> : <img src={preview} alt="" onError={() => setFailedUrl(preview)}/>}</span><span>{index === undefined ? '' : `${index + 1}. `}{document.name}</span></button>; }

export type { EvidenceDocument } from '@/types/EvidenceDocumentCard.type';

import { useEffect, useRef, useState } from "react";
import { Document, Page } from "react-pdf";

import cancelIcon from "@/assets/images/svg/cancel-icon.svg";
import currectIcon from "@/assets/images/svg/currect-icon.svg";
import { pdfOptions } from "../../../utils/pdfjsWorker";
import styles from "./EvidenceDocumentCard.module.scss";

export type DocumentReviewStatus = "approved" | "rejected";

export interface EvidenceDocument {
  id: number | string;
  name: string;
  filePath?: string;
  previewUrl?: string;
  previewLoading?: boolean;
  previewError?: string;
  contentType?: string;
  status: DocumentReviewStatus | null;
}

interface EvidenceDocumentCardProps {
  document: EvidenceDocument;
  index?: number;
  isSelected?: boolean;
  className?: string;
  onSelect?: (document: EvidenceDocument) => void;
}

const statusBadges = {
  approved: { icon: currectIcon, label: "Approved" },
  rejected: { icon: cancelIcon, label: "Rejected" },
};

const EvidenceDocumentCard = ({
  document,
  index,
  isSelected = false,
  className = "",
  onSelect,
}: EvidenceDocumentCardProps) => {
  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const [hasPreviewError, setHasPreviewError] = useState(false);
  const [pdfPreviewWidth, setPdfPreviewWidth] = useState(0);
  const statusBadge = document.status ? statusBadges[document.status] : null;
  const cardClassName = [
    styles.card,
    isSelected ? styles.selected : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const documentLabel =
    typeof index === "number" ? `${index + 1}. ${document.name}` : document.name;
  const isPdfPreview = document.contentType === "application/pdf";
  const shouldShowPreview = Boolean(document.previewUrl && !hasPreviewError);
  const emptyPreviewLabel = document.previewLoading
    ? "Loading..."
    : document.previewError || hasPreviewError
      ? "Preview unavailable"
      : "Not Found";

  useEffect(() => {
    setHasPreviewError(false);
  }, [document.previewUrl]);

  useEffect(() => {
    if (!shouldShowPreview || !isPdfPreview) return;

    const previewFrame = previewFrameRef.current;

    if (!previewFrame) return;

    const updatePreviewWidth = () => {
      setPdfPreviewWidth(Math.max(Math.floor(previewFrame.clientWidth - 12), 1));
    };

    updatePreviewWidth();

    const resizeObserver = new ResizeObserver(updatePreviewWidth);
    resizeObserver.observe(previewFrame);

    return () => resizeObserver.disconnect();
  }, [isPdfPreview, shouldShowPreview]);

  return (
    <button
      type="button"
      className={cardClassName}
      onClick={() => onSelect?.(document)}
      aria-label={`Open ${document.name}`}
    >
      <div className={styles.previewContainer}>
        {statusBadge && (
          <span className={styles.statusBadge} title={statusBadge.label}>
            <img src={statusBadge.icon} alt={statusBadge.label} />
          </span>
        )}

        {shouldShowPreview && isPdfPreview ? (
          <div
            className={`${styles.previewFrame} ${styles.pdfPreviewFrame}`}
            ref={previewFrameRef}
          >
            <Document
              file={document.previewUrl}
              options={pdfOptions}
              loading={null}
              error={<span className={styles.previewState}>Preview unavailable</span>}
              onLoadError={() => setHasPreviewError(true)}
              onSourceError={() => setHasPreviewError(true)}
            >
              <Page
                pageNumber={1}
                width={pdfPreviewWidth || 120}
                renderAnnotationLayer={false}
                renderTextLayer={false}
              />
            </Document>
          </div>
        ) : shouldShowPreview ? (
          <img
            className={styles.previewImage}
            src={document.previewUrl}
            alt={`${document.name} preview`}
            onError={() => setHasPreviewError(true)}
          />
        ) : (
          <div className={styles.emptyPreview}>
            <span>{emptyPreviewLabel}</span>
          </div>
        )}
      </div>

      <span className={styles.documentName}>{documentLabel}</span>
    </button>
  );
};

export default EvidenceDocumentCard;

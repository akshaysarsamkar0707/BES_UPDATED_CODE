import type { DocumentViewerPanelProps } from "@/features/tenders/types/DocumentViewerPanel.type";
import { useEffect, useRef, useState } from "react";
import { Document, Page } from "react-pdf";

import { pdfOptions } from "../../../utils/pdfjsWorker";
import styles from "./DocumentViewerPanel.module.scss";

const getContentTypeFromPath = (path: string) => {
  const extension = path.split(/[?#]/)[0].split(".").pop()?.toLowerCase();

  switch (extension) {
    case "pdf":
      return "application/pdf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    default:
      return "";
  }
};

const getFileExtension = (contentType: string) => {
  switch (contentType) {
    case "application/pdf":
      return "pdf";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/gif":
      return "gif";
    case "image/webp":
      return "webp";
    default:
      return "";
  }
};

const getDownloadFileName = (documentName: string, contentType: string) => {
  const normalizedName =
    documentName
      .trim()
      .replace(/[<>:"/\\|?*]+/g, "-")
      .replace(/\s+/g, " ") || "document";
  const extension = getFileExtension(contentType);

  if (!extension || normalizedName.toLowerCase().endsWith(`.${extension}`)) {
    return normalizedName;
  }

  return `${normalizedName}.${extension}`;
};

const DocumentViewerPanel = ({
  documentUrl = "",
  documentName = "Document",
  contentType = "",
  loading = false,
  error = null,
  showFitDocumentButton = true,
  initialPage = 1,
  autoScrollOnLoad = true,
  pageRanges = [],
  detectedPageCount = 0,
  selectedDocumentId = null,
  onPageRangeSelect,
}: DocumentViewerPanelProps) => {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);
  const viewerContentType = contentType || getContentTypeFromPath(documentUrl);
  const isImageDocument = viewerContentType.startsWith("image/");
  const isPdfDocument = viewerContentType === "application/pdf";
  const previewTransform = {
    transform: `scale(${scale})`,
  };
  const resolvedInitialPage = Number.isFinite(initialPage)
    ? Math.max(Math.trunc(initialPage), 1)
    : 1;

  const handleDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setTotalPages(numPages);
    setCurrentPage(Math.min(resolvedInitialPage, numPages));
    pageRefs.current = Array.from({ length: numPages }, () => null);
  };

  const scrollToPage = (
    pageNumber: number,
    behavior: ScrollBehavior = "smooth"
  ) => {
    const nextPage = Math.min(Math.max(pageNumber, 1), totalPages || 1);

    setCurrentPage(nextPage);
    pageRefs.current[nextPage - 1]?.scrollIntoView({
      behavior,
      block: "start",
    });
  };

  const handlePreviousPage = () => {
    scrollToPage(currentPage - 1);
  };

  const handleNextPage = () => {
    scrollToPage(currentPage + 1);
  };

  const handleZoomOut = () => {
    setScale((value) => Math.max(Number((value - 0.2).toFixed(1)), 0.6));
  };

  const handleZoomIn = () => {
    setScale((value) => Math.min(Number((value + 0.2).toFixed(1)), 2));
  };

  const handleFitDocument = () => {
    setScale(1);
  };

  const handleDownloadDocument = () => {
    if (!documentUrl) return;

    const link = document.createElement("a");
    link.href = documentUrl;
    link.download = getDownloadFileName(documentName, viewerContentType);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleViewerScroll = () => {
    if (!isPdfDocument || !viewerRef.current || totalPages <= 1) return;

    const viewerTop = viewerRef.current.getBoundingClientRect().top;
    const visiblePage = pageRefs.current.reduce(
      (closestPage, pageElement, index) => {
        if (!pageElement) return closestPage;

        const distance = Math.abs(
          pageElement.getBoundingClientRect().top - viewerTop - 24
        );

        return distance < closestPage.distance
          ? { pageNumber: index + 1, distance }
          : closestPage;
      },
      { pageNumber: currentPage, distance: Number.POSITIVE_INFINITY }
    );

    if (visiblePage.pageNumber !== currentPage) {
      setCurrentPage(visiblePage.pageNumber);
    }
  };

  useEffect(() => {
    setPdfLoadError(null);
    viewerRef.current?.scrollTo({
      top: 0,
      behavior: autoScrollOnLoad ? "auto" : "instant",
    });
    setCurrentPage(1);
    setTotalPages(0);
    pageRefs.current = [];
  }, [autoScrollOnLoad, documentUrl]);

  useEffect(() => {
    if (!autoScrollOnLoad || !isPdfDocument || !documentUrl || !totalPages) return;

    const nextPage = Math.min(resolvedInitialPage, totalPages);

    const frame = window.requestAnimationFrame(() => {
      setCurrentPage(nextPage);
      // Only the viewer moves: scrollIntoView would also drag the page along on a phone.
      const viewer = viewerRef.current;
      const page = pageRefs.current[nextPage - 1];
      if (viewer && page) {
        viewer.scrollTop +=
          page.getBoundingClientRect().top - viewer.getBoundingClientRect().top;
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [autoScrollOnLoad, documentUrl, isPdfDocument, resolvedInitialPage, totalPages]);

  return (
    <section className={styles.viewerPanel} aria-label="Document viewer">
      {pageRanges.length > 0 && (
        <div className={styles.documentScan}>
          <span className={styles.documentScanTitle}>
            Document Scan - {detectedPageCount} Pages Detected
          </span>
          <div className={styles.detectedPages} aria-label="Detected document pages">
            {pageRanges.map((range, index) => {
              const { documentId, pages } = range;
              const firstPage = pages[0];
              const lastPage = pages[pages.length - 1];
              const pageLabel =
                firstPage === lastPage
                  ? String(firstPage)
                  : `${firstPage}-${lastPage}`;
              const isActive = documentId === selectedDocumentId;

              return (
                <button
                  className={`${styles.detectedPage} ${
                    isActive ? styles.activeDetectedPage : ""
                  }`}
                  type="button"
                  key={`${pageLabel}-${index}`}
                  title={`Show document pages ${pageLabel}`}
                  aria-label={`Show document pages ${pageLabel}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onPageRangeSelect?.(documentId)}
                >
                  {pageLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className={styles.viewerToolbar}>
        <div className={styles.documentTitle}>
          <strong>{documentName} <span>
            Page {String(currentPage).padStart(2, "0")} of{" "}
            {String(totalPages || 1).padStart(2, "0")}
          </span></strong>
        </div>

        <div className={styles.toolbarActions}>
          {isPdfDocument && totalPages > 1 && (
            <div className={styles.pageActions}>
              <button
                className={styles.pageIconButton}
                type="button"
                disabled={currentPage === 1}
                onClick={handlePreviousPage}
                aria-label="Previous page"
              >
                <i className="pi pi-angle-left" aria-hidden="true" />
              </button>
              <button
                className={styles.pageIconButton}
                type="button"
                disabled={currentPage === totalPages}
                onClick={handleNextPage}
                aria-label="Next page"
              >
                <i className="pi pi-angle-right" aria-hidden="true" />
              </button>
            </div>
          )}
          <button
            className={styles.iconButton}
            type="button"
            disabled={!documentUrl || loading}
            onClick={handleDownloadDocument}
            aria-label="Download document"
          >
            <i className="pi pi-download" aria-hidden="true" />
          </button>
          <button
            className={styles.iconButton}
            type="button"
            disabled={scale <= 0.6}
            onClick={handleZoomOut}
            aria-label="Zoom out"
          >
            <i className="pi pi-minus" aria-hidden="true" />
          </button>
          <button
            className={styles.iconButton}
            type="button"
            disabled={scale >= 2}
            onClick={handleZoomIn}
            aria-label="Zoom in"
          >
            <i className="pi pi-plus" aria-hidden="true" />
          </button>
          {showFitDocumentButton && (
            <button
              className={styles.iconButton}
              type="button"
              onClick={handleFitDocument}
              aria-label="Fit document"
            >
              <i className="pi pi-window-maximize" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className={styles.viewer} ref={viewerRef} onScroll={handleViewerScroll}>
        {loading ? (
          <div className={styles.viewerState}>Loading document...</div>
        ) : error ? (
          <div className={styles.viewerState}>{error}</div>
        ) : documentUrl ? (
          <>
            {isImageDocument ? (
              <div className={styles.imagePreviewFrame} style={previewTransform}>
                <img
                  className={styles.extractedDocumentImage}
                  src={documentUrl}
                  alt={documentName}
                />
              </div>
            ) : isPdfDocument ? (
              <Document
                file={documentUrl}
                options={pdfOptions}
                onLoadSuccess={handleDocumentLoadSuccess}
                onLoadError={(loadError) => setPdfLoadError(loadError.message)}
                loading={<p>Loading document...</p>}
                error={
                  <p>
                    {pdfLoadError
                      ? `Unable to display this PDF: ${pdfLoadError}`
                      : "Unable to display this PDF."}
                  </p>
                }
              >
                {Array.from({ length: totalPages }, (_, index) => {
                  const pageNumber = index + 1;

                  return (
                    <div
                      className={styles.pdfPageWrap}
                      key={pageNumber}
                      ref={(element) => {
                        pageRefs.current[index] = element;
                      }}
                    >
                      <Page
                        pageNumber={pageNumber}
                        scale={scale}
                        renderAnnotationLayer={false}
                        renderTextLayer={false}
                      />
                    </div>
                  );
                })}
              </Document>
            ) : (
              <div className={styles.viewerState}>
                Unable to preview {viewerContentType || "document"}.
              </div>
            )}
          </>
        ) : (
          <div className={styles.viewerState}>No document selected.</div>
        )}
      </div>
    </section>
  );
};

export default DocumentViewerPanel;

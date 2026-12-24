import { useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import '@/assets/fonts/primeicons/primeicons.css';
import { scheduleRequest } from '@/utils/scheduleRequest';

import { useTokenStore } from "@/store/tokenStore";
import { usePqDocumentListStore } from "@/features/tenders/services/pq-scrutiny/pqDocumentListStore";
import { useBidderHistoryStore } from "@/features/tenders/services/bidders/bidderHistoryStore";
import { useTenderInfoStore } from "@/features/tenders/services/tender/tenderInfoStore";
import DocumentOverviewPanel from "@/features/tenders/components/pq-scrutiny/document-overview-panel/DocumentOverviewPanel";
import DocumentReviewWorkspace from "@/features/tenders/components/pq-scrutiny/document-review-workspace/DocumentReviewWorkspace";
import DocumentSidebar from "@/features/tenders/components/pq-scrutiny/document-sidebar/DocumentSidebar";
import styles from "./BidderDocumentScrutiny.module.scss";
import { scrutinyNavigationPath } from '@/features/tenders/components/pq-scrutiny/pq-scrutiny.utils';

const getText = (
  document: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = "Document"
) => {
  if (!document) return fallback;

  for (const key of keys) {
    const value = document[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const BidderDocumentScrutiny = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accessToken = useTokenStore((state) => state.accessToken);
  const pqDocuments = usePqDocumentListStore((state) => state.pqDocuments);
  const pqScrutinyData = usePqDocumentListStore((state) => state.pqScrutinyData);
  const selectedPqDocumentId = usePqDocumentListStore(
    (state) => state.selectedPqDocumentId
  );
  const uploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.uploadedBiddersSummary
  );
  const fetchUploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.fetchUploadedBiddersSummary
  );
  const fetchTenderHeader = useTenderInfoStore((state) => state.fetchTenderHeader);
  const fetchReadyToReviewPQScrutinyData = usePqDocumentListStore(
    (state) => state.fetchReadyToReviewPQScrutinyData
  );
  const vendorDocumentId = searchParams.get("vendorDocumentId");
  const tenderDocumentId = searchParams.get("tenderDocumentId");
  const routeFileName = searchParams.get("fileName")?.trim() ?? "";
  const totalElapsed = searchParams.get("totalElapsed") ?? "";
  const currentSearch = location.search;
  const uploadedBidder = uploadedBiddersSummary.find((bidder) => {
    const bidderRecord = bidder as Record<string, unknown>;
    const bidderVendorDocumentId =
      bidderRecord.vendorDocumentId ??
      bidderRecord.vendorId ??
      bidderRecord.bidderId ??
      bidderRecord.id;

    return String(bidderVendorDocumentId) === vendorDocumentId;
  }) as Record<string, unknown> | undefined;
  const activeDocument =
    (pqDocuments.find((document) => {
      const documentRecord = document as Record<string, unknown>;
      const documentId =
        documentRecord.vendorDocumentWiseCriteriaId ??
        documentRecord.id ??
        documentRecord.documentId;

      return String(documentId) === selectedPqDocumentId;
    }) as Record<string, unknown> | undefined) ??
    (pqDocuments[0] as Record<string, unknown> | undefined) ??
    null;
  const pqScrutinyRecord =
    pqScrutinyData && typeof pqScrutinyData === "object" && !Array.isArray(pqScrutinyData)
      ? (pqScrutinyData as Record<string, unknown>)
      : null;
  const headerBidderName =
    getText(
      uploadedBidder,
      ["vendorCompanyName", "companyName", "vendorName", "bidderName"],
      ""
    ) ||
    getText(
      pqScrutinyRecord,
      ["vendorCompanyName", "companyName", "vendorName", "bidderName"],
      ""
    ) ||
    routeFileName ||
    getText(
      uploadedBidder,
      ["fileName", "uploadedFileName", "originalFileName"],
      ""
    ) ||
    getText(
      pqScrutinyRecord,
      ["fileName", "uploadedFileName", "originalFileName"],
      ""
    ) ||
    getText(
      activeDocument,
      [
        "vendorCompanyName",
        "companyName",
        "vendorName",
        "bidderName",
        "fileName",
        "uploadedFileName",
        "originalFileName",
        "documentName",
        "name",
      ],
      "Document"
    );

  const handleBidAnalysisClick = () => {
    navigate(scrutinyNavigationPath('/bidder-main', currentSearch));
  };

  const handleCriteriaMappingClick = () => {
    navigate(scrutinyNavigationPath('/mapping-criteria', currentSearch));
  };

  useEffect(() => {
    if (!vendorDocumentId) return;

    const controller = new AbortController();
    scheduleRequest(controller.signal, () => { void fetchReadyToReviewPQScrutinyData(vendorDocumentId, accessToken, { force: true }); });
    return () => controller.abort();
  }, [
    accessToken,
    fetchReadyToReviewPQScrutinyData,
    vendorDocumentId,
  ]);

  useEffect(() => {
    if (!tenderDocumentId) return;

    const controller = new AbortController();
    scheduleRequest(controller.signal, () => {
      void fetchTenderHeader(tenderDocumentId, accessToken);
      void fetchUploadedBiddersSummary(tenderDocumentId, accessToken, true);
    });
    return () => controller.abort();
  }, [
    accessToken,
    fetchTenderHeader,
    fetchUploadedBiddersSummary,
    tenderDocumentId,
  ]);

  return (
    <section className={styles.scrutinyPage} aria-label="Bidder document scrutiny">
      <div className={styles.scrutinyContent}>
        <div className={styles.sidebarColumn}>
          <div className={styles.bidderHeader}>
            <div>
              <h1 title={headerBidderName}>{headerBidderName}</h1>
            </div>
          </div>
          <DocumentSidebar totalElapsed={totalElapsed} />
        </div>

        <DocumentReviewWorkspace />

        <DocumentOverviewPanel />
      </div>

      <footer className={styles.bottomNavigation}>
        <button
          className={styles.previousStepButton}
          type="button"
          onClick={handleBidAnalysisClick}
        >
          <span>Previous</span>
          <strong>Bid Analysis</strong>
        </button>
        <button
          className={styles.nextStepButton}
          type="button"
          onClick={handleCriteriaMappingClick}
        >
          <span>Next</span>
          <strong>Criteria Mapping</strong>
        </button>
        <button
          className={styles.arrowButton}
          type="button"
          aria-label="Next"
          onClick={handleCriteriaMappingClick}
        >
          <i className="pi pi-arrow-right" aria-hidden="true" />
        </button>
      </footer>
    </section>
  );
};

export default BidderDocumentScrutiny;

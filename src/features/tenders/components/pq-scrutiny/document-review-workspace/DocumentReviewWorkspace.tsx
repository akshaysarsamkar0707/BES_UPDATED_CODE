import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { useTokenStore } from "@/store/tokenStore";
import { BASEURL } from "@/config/environment";
import { usePqDocumentListStore } from "@/features/tenders/services/pq-scrutiny/pqDocumentListStore";
import { useViewDocumentStore } from "@/features/tenders/services/pq-scrutiny/viewDocumentStore";
import { useBidderHistoryStore } from "@/features/tenders/services/bidders/bidderHistoryStore";
import DocumentViewerPanel from "@/features/tenders/components/mapping-criteria/document-viewer-panel/DocumentViewerPanel";
import styles from "./DocumentReviewWorkspace.module.scss";

const getText = (
  document: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = ""
) => {
  if (!document) return fallback;

  for (const key of keys) {
    const value = document[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const getPagesFound = (document: Record<string, unknown> | null) => {
  const pagesFound = document?.pagesFound;

  if (!Array.isArray(pagesFound)) return [];

  return pagesFound
    .map((page) => Number(page))
    .filter((page) => Number.isFinite(page))
    .sort((firstPage, secondPage) => firstPage - secondPage);
};

const getAssetUrl = (path: string) => {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;

  const baseUrl = BASEURL.replace(/\/api\/v1\/?$/, "");

  return `${baseUrl}/${path.replace(/^\/+/, "")}`;
};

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

const DocumentReviewWorkspace = () => {
  const [searchParams] = useSearchParams();
  const accessToken = useTokenStore((state) => state.accessToken);
  const pqDocuments = usePqDocumentListStore((state) => state.pqDocuments);
  const pqScrutinyData = usePqDocumentListStore((state) => state.pqScrutinyData);
  const selectedPqDocumentId = usePqDocumentListStore(
    (state) => state.selectedPqDocumentId
  );
  const setSelectedPqDocumentId = usePqDocumentListStore(
    (state) => state.setSelectedPqDocumentId
  );
  const uploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.uploadedBiddersSummary
  );
  const documentUrl = useViewDocumentStore((state) => state.documentUrl);
  const contentType = useViewDocumentStore((state) => state.contentType);
  const documentLoading = useViewDocumentStore((state) => state.loading);
  const documentError = useViewDocumentStore((state) => state.error);
  const fetchViewDocumentByVendorDocumentWiseCriteriaId = useViewDocumentStore(
    (state) => state.fetchViewDocumentByVendorDocumentWiseCriteriaId
  );
  const clearViewDocument = useViewDocumentStore(
    (state) => state.clearViewDocument
  );
  const vendorDocumentId = searchParams.get("vendorDocumentId");
  const routeFileName = searchParams.get("fileName")?.trim() ?? "";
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
  const activeDocumentName = routeFileName || getText(
    uploadedBidder,
    ["fileName", "uploadedFileName", "originalFileName"],
    ""
  ) || getText(
    pqScrutinyData && typeof pqScrutinyData === "object" && !Array.isArray(pqScrutinyData)
      ? (pqScrutinyData as Record<string, unknown>)
      : null,
    ["fileName", "uploadedFileName", "originalFileName"],
    ""
  ) || getText(
    activeDocument,
    ["documentName", "name"],
    "Document"
  );
  const pageRanges = pqDocuments
    .map((document, index) => {
      const documentId =
        document.vendorDocumentWiseCriteriaId ??
        document.id ??
        document.documentId ??
        index;

      return {
        documentId: String(documentId),
        pages: getPagesFound(document),
      };
    })
    .filter((range) => range.pages.length > 0)
    .sort((firstRange, secondRange) => firstRange.pages[0] - secondRange.pages[0]);
  const allPagesFound = Array.from(
    new Set(pageRanges.flatMap((range) => range.pages))
  ).sort(
    (firstPage, secondPage) => firstPage - secondPage
  );
  const extractedDocumentPath = getText(
    activeDocument,
    ["extractedDocumentPath", "extractedDocumentPaths"],
    ""
  );
  const extractedDocumentUrl = getAssetUrl(extractedDocumentPath);
  const viewerDocumentUrl = documentUrl || extractedDocumentUrl;
  const viewerContentType =
    contentType ||
    getContentTypeFromPath(extractedDocumentPath || extractedDocumentUrl) ||
    (extractedDocumentUrl ? "image/*" : "");

  useEffect(() => {
    if (!selectedPqDocumentId) {
      clearViewDocument();
      return;
    }

    fetchViewDocumentByVendorDocumentWiseCriteriaId(
      selectedPqDocumentId,
      accessToken
    );
  }, [
    accessToken,
    clearViewDocument,
    fetchViewDocumentByVendorDocumentWiseCriteriaId,
    selectedPqDocumentId,
  ]);

  useEffect(() => {
    return () => {
      clearViewDocument();
    };
  }, [clearViewDocument]);

  return (
    <section className={styles.workspace} aria-label="Document review workspace">
      <DocumentViewerPanel
        documentUrl={viewerDocumentUrl}
        documentName={activeDocumentName}
        contentType={viewerContentType}
        loading={documentLoading}
        error={documentError}
        autoScrollOnLoad={false}
        pageRanges={pageRanges}
        detectedPageCount={allPagesFound.length}
        selectedDocumentId={selectedPqDocumentId}
        onPageRangeSelect={setSelectedPqDocumentId}
      />
    </section>
  );
};

export default DocumentReviewWorkspace;

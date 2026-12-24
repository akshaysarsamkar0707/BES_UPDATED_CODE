import type { DocumentSidebarProps } from "@/features/tenders/types/DocumentSidebar.type";
import { useEffect, useRef, useState } from "react";

import ReusableCard from "@/features/tenders/components/shared/card/ReusableCard";
import cancelIcon from "@/assets/images/svg/cancel-icon.svg";
import currectIcon from "@/assets/images/svg/currect-icon.svg";
import pendingIcon from "@/assets/images/svg/pending-icon.svg";
import { usePqDocumentListStore } from "@/features/tenders/services/pq-scrutiny/pqDocumentListStore";
import { usePqStatusStore } from "@/features/tenders/services/pq-scrutiny/pqStatus";
import styles from "./DocumentSidebar.module.scss";

type DocumentStatus = "accepted" | "rejected" | "issue";

interface SidebarDocumentItem {
  id: string;
  name: string;
  status: DocumentStatus;
  aiResult: string;
  aiStatusIcon: string;
  manualStatus?: DocumentStatus;
  page: string;
  confidence: string;
  documentSearchText: string;
}

const getText = (
  document: Record<string, unknown>,
  keys: string[],
  fallback = ""
) => {
  for (const key of keys) {
    const value = document[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const getSearchText = (document: Record<string, unknown>, keys: string[]) =>
  keys
    .map((key) => {
      const value = document[key];

      if (typeof value === "string" || typeof value === "number") {
        return String(value);
      }

      return "";
    })
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const getDocumentId = (document: Record<string, unknown>, index: number) =>
  getText(
    document,
    ["vendorDocumentWiseCriteriaId", "id", "documentId"],
    `document-${index}`
  );

const getKnownStatus = (value: string): DocumentStatus | undefined => {
  const status = value.toLowerCase();

  if (/reject|fail|not approved|not accepted/.test(status)) return "rejected";
  if (/issue|warning|flag/.test(status)) return "issue";
  if (/approved|accepted/.test(status)) return "accepted";
};

const getAiStatusIcon = (status?: DocumentStatus) => {
  if (status === "accepted") return currectIcon;
  if (status === "rejected") return cancelIcon;

  return pendingIcon;
};

const manualStatusIcons: Partial<Record<DocumentStatus, { icon: string; label: string }>> = {
  accepted: { icon: "pi-check", label: "Manually approved" },
  rejected: { icon: "pi-times", label: "Manually rejected" },
};

const formatConfidence = (value: string) => {
  if (!value) return "0%";

  const numericValue = Number(value);

  if (!Number.isNaN(numericValue)) {
    return `${Math.round(numericValue)}%`;
  }

  return value.includes("%") ? value : `${value}%`;
};

const getPagesFound = (document: Record<string, unknown>) => {
  const pagesFound = document.pagesFound;

  if (Array.isArray(pagesFound)) {
    return pagesFound
      .map((page) => Number(page))
      .filter((page) => Number.isFinite(page))
      .sort((firstPage, secondPage) => firstPage - secondPage);
  }

  return [];
};

const getPageLabel = (document: Record<string, unknown>) => {
  const pagesFound = getPagesFound(document);

  if (pagesFound.length) {
    const firstPage = pagesFound[0];
    const lastPage = pagesFound[pagesFound.length - 1];

    return firstPage === lastPage ? `P. ${firstPage}` : `P. ${firstPage}-${lastPage}`;
  }

  return `P. ${getText(document, ["page", "pageNo", "pageNumber"], "10")}`;
};

const getSidebarDocument = (
  document: Record<string, unknown>,
  index: number,
  manualStatuses: Record<string, string>
): SidebarDocumentItem => {
  const id = getDocumentId(document, index);
  const manualStatus = getKnownStatus(
    manualStatuses[id] ||
      getText(document, ["manuallyPqScrutinyStatus", "manualPqScrutinyStatus"])
  );
  const aiResult = getText(document, ["aiResult"], "Pending By AI");
  const aiStatus = getKnownStatus(aiResult);
  const status =
    manualStatus ??
    aiStatus ??
    getKnownStatus(
      getText(document, ["status", "reviewStatus", "aiStatus", "decision", "result"])
    ) ??
    "accepted";
  const documentSearchText = getSearchText(document, [
    "documentName",
    "documentType",
    "name",
    "fileName",
    "uploadedFileName",
    "originalFileName",
    "extractedDocumentPath",
    "extractedDocumentPaths",
  ]);
  return {
    id,
    name: getText(
      document,
      [
        "documentName",
        "documentType",
        "name",
        "criteriaName",
        "fileName",
        "title",
      ],
      `Document ${index + 1}`
    ),
    status,
    aiResult,
    aiStatusIcon: getAiStatusIcon(aiStatus),
    manualStatus,
    page: getPageLabel(document),
    confidence: formatConfidence(
      getText(
        document,
        [
          "overallConfidence",
          "confidence",
          "confidenceScore",
          "aiConfidence",
          "matchPercentage",
        ],
        "90"
      )
    ),
    documentSearchText,
  };
};

const formatTotalElapsed = (elapsed?: string) => {
  if (!elapsed?.trim()) return "";

  const parts = elapsed.split(":");
  let totalSeconds: number;

  if (parts.length >= 3) {
    totalSeconds =
      (Number.parseInt(parts[parts.length - 3], 10) || 0) * 3600 +
      (Number.parseInt(parts[parts.length - 2], 10) || 0) * 60 +
      (Number.parseFloat(parts[parts.length - 1]) || 0);
  } else if (parts.length === 2) {
    totalSeconds =
      (Number.parseInt(parts[0], 10) || 0) * 60 +
      (Number.parseFloat(parts[1]) || 0);
  } else {
    totalSeconds = Number.parseFloat(parts[0]) || 0;
  }

  const wholeSeconds = Math.floor(totalSeconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
};

const DocumentSidebar = ({ totalElapsed }: DocumentSidebarProps) => {
  const [documentSearch, setDocumentSearch] = useState("");
  const documentListRef = useRef<HTMLDivElement>(null);
  const selectedRowRef = useRef<HTMLButtonElement>(null);
  const pqDocuments = usePqDocumentListStore((state) => state.pqDocuments);
  const selectedPqDocumentId = usePqDocumentListStore(
    (state) => state.selectedPqDocumentId
  );
  const setSelectedPqDocumentId = usePqDocumentListStore(
    (state) => state.setSelectedPqDocumentId
  );
  const manualStatuses = usePqStatusStore((state) => state.statusesByCriteriaId);
  const loading = usePqDocumentListStore((state) => state.loading);
  const error = usePqDocumentListStore((state) => state.error);
  const documents = pqDocuments.map((document, index) =>
    getSidebarDocument(document, index, manualStatuses)
  );
  const normalizedDocumentSearch = documentSearch.trim().toLowerCase();
  const filteredDocuments = documents.filter((document) => {
    return (
      !normalizedDocumentSearch ||
      `${document.name} ${document.documentSearchText}`
        .toLowerCase()
        .includes(normalizedDocumentSearch)
    );
  });
  const acceptedCount = documents.filter(
    (document) => document.status === "accepted"
  ).length;
  const rejectedCount = documents.filter(
    (document) => document.status === "rejected"
  ).length;
  const filterTabs = [
    { label: "All", count: documents.length, active: true },
    { label: "Reviewed", count: documents.length },
    { label: "Accepted", count: acceptedCount },
    { label: "Rejected", count: rejectedCount },
  ];
  const formattedTotalElapsed = formatTotalElapsed(totalElapsed);

  useEffect(() => {
    const documentList = documentListRef.current;
    const selectedRow = selectedRowRef.current;
    if (!documentList || !selectedRow) return;

    const listBounds = documentList.getBoundingClientRect();
    const rowBounds = selectedRow.getBoundingClientRect();

    if (rowBounds.top < listBounds.top) {
      documentList.scrollTop += rowBounds.top - listBounds.top;
    } else if (rowBounds.bottom > listBounds.bottom) {
      documentList.scrollTop += rowBounds.bottom - listBounds.bottom;
    }
  }, [selectedPqDocumentId]);

  return (
    <ReusableCard className={styles.sidebarCard}>
      <aside className={styles.documentSidebar} aria-label="Documents">
        <div className={styles.sidebarHeading}>
          <h2>Documents</h2>
          {formattedTotalElapsed && (
            <span
              className={styles.totalElapsed}
              aria-label={`Total elapsed ${formattedTotalElapsed}`}
            >
              <span className={styles.elapsedFormatLabel}>HH:MM:SS</span>
              {formattedTotalElapsed}
            </span>
          )}
        </div>

        <label className={styles.searchBox}>
          <i className="pi pi-search" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search Document"
            value={documentSearch}
            onChange={(event) => setDocumentSearch(event.target.value)}
          />
        </label>

        <div className={styles.filterTabs}>
          {filterTabs.map((tab) => {
            const tabCount = tab.count.toString().padStart(2, "0");
            const tabTooltip = `${tab.label}: ${tabCount} document${
              tab.count === 1 ? "" : "s"
            }`;

            return (
              <button
                className={`${styles.filterTab} ${tab.active ? styles.activeTab : ""}`}
                type="button"
                key={tab.label}
                title={tabTooltip}
                aria-label={tabTooltip}
              >
                <span className={styles.filterTabLabel}>{tab.label}</span>
                <span className={styles.filterTabCount}>{tabCount}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className={styles.emptyState}>Loading documents...</div>
        ) : error ? (
          <div className={styles.emptyState}>{error}</div>
        ) : filteredDocuments.length ? (
          <div className={styles.documentList} ref={documentListRef}>
            {filteredDocuments.map((document, index) => {
              const isSelected =
                document.id === selectedPqDocumentId ||
                (!selectedPqDocumentId && index === 0);
              const manualStatusIcon =
                document.manualStatus && manualStatusIcons[document.manualStatus];

              return (
                <button
                  className={`${styles.documentRow} ${
                    isSelected ? styles.selectedRow : ""
                  } ${
                    isSelected && document.status === "accepted"
                      ? styles.selectedAcceptedRow
                      : ""
                  } ${
                    isSelected && document.status === "rejected"
                      ? styles.selectedRejectedRow
                      : ""
                  } ${
                    isSelected && document.status === "issue"
                      ? styles.selectedIssueRow
                      : ""
                  }`}
                  type="button"
                  key={document.id}
                  ref={isSelected ? selectedRowRef : undefined}
                  aria-current={isSelected || undefined}
                  title={document.name}
                  onClick={() => setSelectedPqDocumentId(document.id)}
                >
                  <span className={styles.statusIcon} title={document.aiResult}>
                    <img src={document.aiStatusIcon} alt={document.aiResult} />
                  </span>
                  <span className={styles.documentLabel}>
                    <span className={styles.documentName} title={document.name}>
                      {document.name}
                    </span>
                    {manualStatusIcon && (
                      <i
                        className={`pi ${manualStatusIcon.icon} ${styles.manualStatusIcon}`}
                        role="img"
                        aria-label={manualStatusIcon.label}
                        title={manualStatusIcon.label}
                      />
                    )}
                  </span>
                  <span className={styles.documentMeta}>
                    <span title={document.page}>{document.page}</span>
                    <small>{document.confidence}</small>
                  </span>
                </button>
              );
            })}
          </div>
        ) : documents.length ? (
          <div className={styles.emptyState}>No matching documents found</div>
        ) : (
          <div className={styles.emptyState}>No documents found</div>
        )}
      </aside>
    </ReusableCard>
  );
};

export default DocumentSidebar;

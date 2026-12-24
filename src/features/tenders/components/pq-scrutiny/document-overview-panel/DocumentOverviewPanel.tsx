import { useEffect, useState } from "react";
import { Check as IoIosCheckmark, X as MdOutlineClose } from "lucide-react";

import ReusableCard from "@/features/tenders/components/shared/card/ReusableCard";
import cancelIcon from "@/assets/images/svg/cancel-icon.svg";
import manualApprovedIcon from "@/assets/images/svg/manual-approved.svg";
import aiStarIcon from "@/assets/images/svg/ai-star-icons.svg";
import { useTokenStore } from "@/store/tokenStore";
import { showSonnerToastMassage } from "@/features/tenders/components/shared/sonner-toast-massage/toastMassageService";
import {
  getMappedCriteriaList,
  getPqCriteriaProgress,
  type MappedCriteriaRecord,
  usePqDocumentListStore,
} from "@/features/tenders/services/pq-scrutiny/pqDocumentListStore";
import {
  type ManualPqScrutinyStatus,
  usePqStatusStore,
} from "@/features/tenders/services/pq-scrutiny/pqStatus";
import styles from "./DocumentOverviewPanel.module.scss";

interface EvidenceItem {
  label: string;
  value: string;
}

type StatusButtonState = "approved" | "rejected" | null;

const getText = (
  document: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = "NA"
) => {
  if (!document) return fallback;

  for (const key of keys) {
    const value = document[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const getCriteriaTypeLabel = (criteria: MappedCriteriaRecord | null) => {
  const criteriaType = getText(criteria, ["criteria_type", "criteriaType"], "")
    .toLowerCase()
    .trim();

  if (criteriaType.includes("commercial")) return "Commercial";
  if (criteriaType.includes("prequalification")) return "Pre-qualification";
  if (criteriaType.includes("technical")) return "Technical";

  return "";
};

const getDocumentId = (document: Record<string, unknown> | null) => {
  const documentId =
    document?.vendorDocumentWiseCriteriaId ?? document?.id ?? document?.documentId;

  return documentId === null || documentId === undefined ? "" : String(documentId);
};

const getDocumentPagesLabel = (document: Record<string, unknown> | null) => {
  const pagesFound = document?.pagesFound;

  if (Array.isArray(pagesFound)) {
    const pages = pagesFound
      .map(Number)
      .filter((page) => Number.isFinite(page))
      .sort((firstPage, secondPage) => firstPage - secondPage);

    if (pages.length) {
      return `Pages ${pages
        .map((page) => String(page).padStart(2, "0"))
        .join(", ")}`;
    }
  }

  const page = getText(document, ["page", "pageNo", "pageNumber"], "");
  return page ? `Pages ${page.padStart(2, "0")}` : "";
};

const getCriteriaTitle = (criteria: MappedCriteriaRecord) =>
  `${getText(criteria, ["clause_no", "clauseNo"], "")} - ${getText(
    criteria,
    ["title"],
    "Criteria"
  )}`.replace(/^\s*-\s*/, "");

const formatEvidenceLabel = (label: string) =>
  label
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .trim();

const formatUniquenessLevel = (value: string) => {
  if (!value) return "NA";
  if (value.includes("%")) return value;

  const numericValue = Number(value);
  return Number.isFinite(numericValue)
    ? `${Math.round(numericValue)}%`
    : `${value}%`;
};

const getEvidenceItems = (
  document: Record<string, unknown> | null,
  activeCriteria?: MappedCriteriaRecord | null
): EvidenceItem[] => {
  const aiEvidence = document?.aiEvidence;

  if (aiEvidence && typeof aiEvidence === "object" && !Array.isArray(aiEvidence)) {
    return Object.entries(aiEvidence as Record<string, unknown>)
      .filter(([, value]) => value !== null && value !== undefined && String(value).trim())
      .map(([label, value]) => ({
        label: `${formatEvidenceLabel(label)}:`,
        value: String(value),
      }));
  }

  return (activeCriteria ? [activeCriteria] : getMappedCriteriaList(document))
    .map((criteria) => ({
      label: "",
      value: getText(criteria, ["reason", "ai_evidence", "aiEvidence"], ""),
    }))
    .filter((item) => item.value.trim());
};

const getStatusButtonState = (
  ...values: Array<string | null | undefined>
): StatusButtonState => {
  const status = values.join(" ").toLowerCase();

  if (
    status.includes("reject") ||
    status.includes("fail") ||
    status.includes("not approved") ||
    status.includes("not accepted") ||
    status.includes("not verified") ||
    status.includes("not found") ||
    status.includes("missing") ||
    status.includes("invalid")
  ) {
    return "rejected";
  }

  if (
    status.includes("approved") ||
    status.includes("accepted") ||
    status.includes("verified") ||
    status.includes("pass")
  ) {
    return "approved";
  }

  return null;
};

const DocumentOverviewPanel = () => {
  const [activeCriteriaIndex, setActiveCriteriaIndex] = useState(0);
  const [isRequirementExpanded, setIsRequirementExpanded] = useState(false);
  const accessToken = useTokenStore((state) => state.accessToken);
  const pqDocuments = usePqDocumentListStore((state) => state.pqDocuments);
  const selectedPqDocumentId = usePqDocumentListStore(
    (state) => state.selectedPqDocumentId
  );
  const statusesByCriteriaId = usePqStatusStore(
    (state) => state.statusesByCriteriaId
  );
  const loadingByCriteriaId = usePqStatusStore(
    (state) => state.loadingByCriteriaId
  );
  const updateManualPqScrutinyDocumentCriteria = usePqStatusStore(
    (state) => state.updateManualPqScrutinyDocumentCriteria
  );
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
  const activeDocumentIndex = Math.max(
    pqDocuments.findIndex((document) => document === activeDocument),
    0
  );
  const activeDocumentId = getDocumentId(activeDocument);
  const mappedCriteria = getMappedCriteriaList(activeDocument);
  const currentCriteriaIndex = Math.min(
    activeCriteriaIndex,
    Math.max(mappedCriteria.length - 1, 0)
  );
  const activeCriteria = mappedCriteria[currentCriteriaIndex] ?? null;
  const criteriaProgress = activeCriteria && getPqCriteriaProgress(activeCriteria);
  const { approvedCount, requiredCount } = criteriaProgress ?? { approvedCount: 0, requiredCount: 0 };
  const isFullyMet = criteriaProgress !== null && approvedCount === requiredCount;
  const criteriaStatus = isFullyMet
    ? { label: "Fully Met", className: styles.criteriaFullyMet }
    : approvedCount > 0
      ? { label: "Partially Met", className: styles.criteriaPartiallyMet }
      : { label: "Not Met", className: styles.criteriaNotMet };
  const progressPercentage = isFullyMet ? 100 : requiredCount ? (approvedCount / requiredCount) * 100 : 0;
  const progressLabel = `${approvedCount} of ${requiredCount} Required Documents Approved`;
  const evidenceItems = getEvidenceItems(activeDocument, activeCriteria);
  const activeCriteriaTypeLabel = activeCriteria
    ? getCriteriaTypeLabel(activeCriteria)
    : "";
  const activeCriteriaTitle = activeCriteria
    ? getCriteriaTitle(activeCriteria)
    : "";
  const activeCriteriaRequirement = activeCriteria
    ? getText(activeCriteria, ["requirement"], "No requirement found.")
    : "";
  const documentName = getText(activeDocument, ["documentName", "name"], "Document");
  const documentPagesLabel = getDocumentPagesLabel(activeDocument);
  const uniquenessLevel = formatUniquenessLevel(
    getText(
      activeDocument,
      [
        "overallConfidence",
        "uniquenessLevel",
        "uniqueness_level",
        "uniqueLevel",
        "uniquenessPercentage",
        "uniquenessScore",
      ],
      ""
    )
  );
  const aiResult = getText(activeDocument, ["aiResult"], "Pending By AI");
  const manualPqStatus =
    statusesByCriteriaId[activeDocumentId] ||
    getText(
      activeDocument,
      [
        "manuallyPqScrutinyStatus",
        "manualPqScrutinyStatus",
        "manualPqScrutinyDocumentCriteriaStatus",
        "manualScrutinyStatus",
        "pqScrutinyStatus",
      ],
      ""
    );
  const documentReviewStatus = getText(
    activeDocument,
    [
      "status",
      "reviewStatus",
      "aiStatus",
      "decision",
      "result",
      "extractedDocumentStatus",
      "documentStatus",
    ],
    ""
  );
  const activeStatusButton =
    getStatusButtonState(manualPqStatus) ??
    getStatusButtonState(documentReviewStatus) ??
    getStatusButtonState(aiResult);
  const aiResultStatus = getStatusButtonState(aiResult);
  const isUpdatingStatus = Boolean(loadingByCriteriaId[activeDocumentId]);

  useEffect(() => {
    setActiveCriteriaIndex(0);
  }, [activeDocumentId]);

  useEffect(() => {
    setIsRequirementExpanded(false);
  }, [activeDocumentId, currentCriteriaIndex]);

  const handleStatusUpdate = async (status: ManualPqScrutinyStatus) => {
    if (!activeDocumentId || isUpdatingStatus) return;

    const reviewedVendorDocumentId =
      usePqDocumentListStore.getState().lastFetchedVendorDocumentId;

    try {
      const result = await updateManualPqScrutinyDocumentCriteria(
        activeDocumentId,
        status,
        accessToken
      );

      showSonnerToastMassage(
        "success",
        result.message ?? "PQ scrutiny status updated successfully"
      );

      if (reviewedVendorDocumentId) {
        await usePqDocumentListStore.getState().fetchReadyToReviewPQScrutinyData(
          reviewedVendorDocumentId,
          accessToken,
          { refresh: true }
        );
      }

      const documentList = usePqDocumentListStore.getState();
      if (
        documentList.lastFetchedVendorDocumentId !== reviewedVendorDocumentId ||
        documentList.selectedPqDocumentId !== selectedPqDocumentId
      ) {
        return;
      }

      const reviewedIndex = documentList.pqDocuments.findIndex(
        (document) => getDocumentId(document) === activeDocumentId
      );
      if (reviewedIndex === -1) return;

      const nextDocumentId = getDocumentId(
        documentList.pqDocuments[reviewedIndex + 1] ?? null
      );
      if (nextDocumentId) {
        documentList.setSelectedPqDocumentId(nextDocumentId);
      }
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error
          ? error.message
          : "Failed to update PQ scrutiny status"
      );
    }
  };

  return (
    <ReusableCard className={styles.overviewCard}>
      <aside className={styles.overviewPanel} aria-label="Document overview">
        <h2>Overview</h2>

        <div className={styles.documentCard}>
          <section className={styles.documentBlock}>
            <div className={styles.sectionLabelRow}>
              <span className={styles.sectionLabel}>Document</span>
              <span className={styles.documentCount}>
                {pqDocuments.length
                  ? String(activeDocumentIndex + 1).padStart(2, "0")
                  : "00"}{" "}
                of{" "}
                {String(pqDocuments.length || 0).padStart(2, "0")}
              </span>
            </div>
            <div className={styles.documentNameRow}>
              <div className={styles.documentDetails}>
                <strong title={documentName}>{documentName}</strong>
                {documentPagesLabel && (
                  <span className={styles.documentPages}>{documentPagesLabel}</span>
                )}
              </div>
              <span title="Verified By AI">Verified By AI</span>
            </div>
          </section>

          <section className={styles.aiStatusSection}>
            <div className={styles.aiResultBlock} aria-label="AI result">
              <div
                className={`${styles.aiResultStatus} ${
                  aiResultStatus === "rejected" ? styles.rejectedResult : ""
                }`}
              >
                {aiResultStatus === "rejected" ? (
                  <img src={cancelIcon} alt="" />
                ) : (
                  <img src={aiStarIcon} alt="" />
                )}
                <span title={aiResult}>{aiResult}</span>
              </div>
            </div>
          </section>
        </div>
        <div className={styles.overviewScrollContent}>
          <p className={styles.uniquenessLevel}>
            Uniqueness Level : {uniquenessLevel}
          </p>

          <section className={styles.criteriaBlock}>
          <div className={styles.criteriaHeader}>
            <div className={styles.criteriaHeadingLabel}>
              <span className={styles.sectionLabel}>Criteria</span>
              {activeCriteriaTypeLabel && (
                <span
                  className={
                    activeCriteriaTypeLabel === "Commercial"
                      ? styles.commercialCriteriaBadge
                      : styles.technicalCriteriaBadge
                  }
                >
                  {activeCriteriaTypeLabel}
                </span>
              )}
            </div>
            {mappedCriteria.length > 0 && (
              <div className={styles.criteriaNavigation}>
                <button
                  type="button"
                  aria-label="Previous criterion"
                  disabled={currentCriteriaIndex === 0}
                  onClick={() => setActiveCriteriaIndex(currentCriteriaIndex - 1)}
                >
                  <i className="pi pi-angle-left" aria-hidden="true" />
                </button>
                <span>
                  {String(currentCriteriaIndex + 1).padStart(2, "0")} of{" "}
                  {String(mappedCriteria.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  aria-label="Next criterion"
                  disabled={currentCriteriaIndex >= mappedCriteria.length - 1}
                  onClick={() => setActiveCriteriaIndex(currentCriteriaIndex + 1)}
                >
                  <i className="pi pi-angle-right" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          {activeCriteria ? (
            <article
              className={styles.criteriaItem}
              title={`${activeCriteriaTitle}\n${activeCriteriaRequirement}`}
            >
              <strong title={activeCriteriaTitle}>{activeCriteriaTitle}</strong>
              <p
                className={`${styles.criteriaRequirement} ${
                  isRequirementExpanded ? styles.criteriaRequirementExpanded : ""
                }`}
                title={activeCriteriaRequirement}
              >
                {activeCriteriaRequirement}
              </p>
              {!isRequirementExpanded && (
                <button
                  className={styles.viewMoreButton}
                  type="button"
                  aria-expanded={false}
                  onClick={() => setIsRequirementExpanded(true)}
                >
                  View More
                </button>
              )}
              <div className={criteriaStatus.className}>
                <div className={styles.criteriaStatus}>
                  <strong>Criteria Status</strong>
                  <span className={styles.criteriaStatusBadge}>{criteriaStatus.label}</span>
                </div>
                {criteriaProgress && (
                  <>
                    <div
                      className={styles.criteriaProgressTrack}
                      role="progressbar"
                      aria-label="Required document approvals"
                      aria-valuenow={progressPercentage}
                      aria-valuetext={progressLabel}
                    >
                      <div
                        className={styles.criteriaProgressFill}
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                    <span className={styles.criteriaProgressLabel}>{progressLabel}</span>
                  </>
                )}
              </div>
            </article>
          ) : (
            <strong>No Criteria Mapped</strong>
          )}
          </section>

          <section className={styles.evidenceBlock}>
          <h3>Reason</h3>
          <div className={styles.evidenceList}>
            {evidenceItems.length ? (
              evidenceItems.map((item) => (
              <div
                className={styles.evidenceItem}
                key={`${item.label}-${item.value}`}
                title={`${item.label} ${item.value}`}
              >
                <div className={styles.evidenceText}>
                  {item.label && <strong title={item.label}>{item.label}</strong>}
                  <span className={styles.evidenceValue} title={item.value}>
                    {item.value}
                  </span>
                </div>
              </div>
              ))
            ) : (
              <span className={styles.emptyEvidence}>No AI evidence found</span>
            )}
          </div>
          </section>
        </div>

        <section className={styles.statusBlock}>
          <span className={styles.verifiedByAi}>Verified By AI</span>
          <h3>Document Is</h3>
          <div className={styles.statusActions}>
            <button
              className={`${styles.approvedButton} ${
                activeStatusButton === "approved" ? styles.selectedStatusButton : ""
              }`}
              type="button"
              disabled={!activeDocumentId || isUpdatingStatus}
              onClick={() => handleStatusUpdate("APPROVED")}
            >
              <IoIosCheckmark aria-hidden="true" />
              Approved
            </button>
            <button
              className={`${styles.rejectButton} ${
                activeStatusButton === "rejected" ? styles.selectedStatusButton : ""
              }`}
              type="button"
              disabled={!activeDocumentId || isUpdatingStatus}
              onClick={() => handleStatusUpdate("REJECTED")}
            >
              <MdOutlineClose aria-hidden="true" />
              Reject
            </button>
            <button
              className={styles.manualApprovedButton}
              type="button"
              aria-label="Manually approve document"
              title="Manually approve document"
              disabled={!activeDocumentId || isUpdatingStatus}
              onClick={() => handleStatusUpdate("APPROVED")}
            >
              <img src={manualApprovedIcon} alt="" aria-hidden="true" />
            </button>
          </div>
          <span className={styles.statusHint}>
            You can override and change the status
          </span>
        </section>
      </aside>
    </ReusableCard>
  );
};

export default DocumentOverviewPanel;

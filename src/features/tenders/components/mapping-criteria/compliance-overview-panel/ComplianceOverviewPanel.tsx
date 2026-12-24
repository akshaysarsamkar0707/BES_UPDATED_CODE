import { useEffect, useMemo } from "react";

import AppButton from "../../shared/appbutton/AppButton";
import EvidenceDocumentCard, {
  type DocumentReviewStatus,
  type EvidenceDocument,
} from "../../shared/evidence-document-card/EvidenceDocumentCard";
import ExpandableText from "../../shared/expandable-text/ExpandableText";
import cancelIcon from "@/assets/images/svg/cancel-icon.svg";
import currectIcon from "@/assets/images/svg/currect-icon.svg";
import flagIcon from "@/assets/images/svg/flag.svg";
import { useTokenStore } from '@/store/tokenStore';
import {
  usePrequalificationCriteriaStore,
  useTechnicalCriteriaStore,
  type TechnicalCriteriaDocument,
  type TechnicalCriteriaItem,
} from "../../../services/criteria/technicalCriteria";
import {
  getNormalizedFilePath,
  useCriteriaViewStore,
} from "../../../services/bidders/criteriaViewStore";
import {
  type CommercialCriteriaItem,
  useCommercialCriteriaStore,
} from "../../../services/bidders/commercialCriteriaStore";
import { showSonnerToastMassage } from "../../shared/sonner-toast-massage/toastMassageService";
import {
  type ManualTechnicalCriteriaStatus,
  usePassAndFailPrequalificationCriteriaStore,
  usePassAndFailTechnicalCriteriaStore,
} from "../../../services/criteria/passAndFailTechnicalCriteriaStore";
import styles from "./ComplianceOverviewPanel.module.scss";

type OverrideStatus = "pass" | "fail" | null;
type ComplianceStatus = "approved" | "rejected" | "partial";
// "prequalification" and "technical" share one shape of clause store.
type CriteriaTab = "prequalification" | "technical" | "commercial";
type SelectedCriteria = TechnicalCriteriaItem | CommercialCriteriaItem;

const clauseStoreFor = (tab: CriteriaTab) =>
  tab === "prequalification" ? usePrequalificationCriteriaStore : useTechnicalCriteriaStore;

const clauseLabel = (tab: CriteriaTab) =>
  tab === "prequalification" ? "Pre-qualification" : "Technical";

interface ComplianceOverviewPanelProps {
  activeCriteriaTab: CriteriaTab;
  selectedDocumentId?: EvidenceDocument["id"] | null;
  onDocumentSelect?: (document: EvidenceDocument) => void;
  onDocumentClear?: () => void;
}

const getStatusKind = (...values: Array<string | null | undefined>): ComplianceStatus => {
  const status = values.join(" ").toLowerCase();

  if (status.includes("partial") || status.includes("flag")) return "partial";

  if (
    status.includes("reject") ||
    status.includes("fail") ||
    status.includes("not fulfilled") ||
    status.includes("missing") ||
    status.includes("not found")
  ) {
    return "rejected";
  }

  return "approved";
};

const getDocumentReviewStatus = (
  document: TechnicalCriteriaDocument
): DocumentReviewStatus | null => {
  const status = document.extractedCriteriaWiseManuallyDocStatus?.trim().toLowerCase();

  return status === "approved" || status === "rejected" ? status : null;
};

const getStatusIcon = (status: ComplianceStatus) =>
  status === "rejected"
    ? cancelIcon
    : status === "partial"
      ? flagIcon
      : currectIcon;

const getStatusLabel = (status: ComplianceStatus) =>
  status === "rejected"
    ? "Criterion Failed"
    : status === "partial"
      ? "Partially Fulfilled"
      : "Criterion Passed";

const getOverrideStatusFromManualStatus = (
  status?: string | null
): OverrideStatus => {
  const normalizedStatus = status?.toLowerCase() ?? "";

  if (normalizedStatus.includes("approved")) return "pass";
  if (normalizedStatus.includes("rejected")) return "fail";

  return null;
};

const getOverrideStatusFromComplianceStatus = (
  status: ComplianceStatus
): OverrideStatus => {
  if (status === "partial") return null;

  return status === "rejected" ? "fail" : "pass";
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

const canPreviewDocument = (contentType: string) =>
  contentType.startsWith("image/") || contentType === "application/pdf";

const getSelectedTechnicalCriteria = (tab: CriteriaTab) => {
  const { technicalCriteria, selectedTechnicalCriteriaId } = clauseStoreFor(tab).getState();

  return (
    technicalCriteria.find(
      (criteria) =>
        String(criteria.technicalCriteriaId) === selectedTechnicalCriteriaId
    ) ??
    technicalCriteria[0] ??
    null
  );
};

const getSelectedCommercialCriteria = () => {
  const commercialCriteria =
    useCommercialCriteriaStore.getState().commercialCriteria;
  const selectedCommercialCriteriaId =
    useCommercialCriteriaStore.getState().selectedCommercialCriteriaId;

  return (
    commercialCriteria.find(
      (criteria) =>
        String(criteria.commercialCriteriaId) === selectedCommercialCriteriaId
    ) ??
    commercialCriteria[0] ??
    null
  );
};

const getCriteriaItemId = (criteria: SelectedCriteria | null) => {
  if (!criteria) return "";
  if ("technicalCriteriaId" in criteria && criteria.technicalCriteriaId !== undefined) {
    return String(criteria.technicalCriteriaId);
  }
  if ("commercialCriteriaId" in criteria && criteria.commercialCriteriaId !== undefined) {
    return String(criteria.commercialCriteriaId);
  }

  return "";
};

const getCriteriaSelection = (tab: CriteriaTab) => {
  if (tab === "commercial") {
    const state = useCommercialCriteriaStore.getState();
    return {
      items: state.commercialCriteria,
      selectedId: state.selectedCommercialCriteriaId,
      vendorDocumentId: state.lastFetchedVendorDocumentId,
      select: state.setSelectedCommercialCriteriaId,
    };
  }

  const state = clauseStoreFor(tab).getState();
  return {
    items: state.technicalCriteria,
    selectedId: state.selectedTechnicalCriteriaId,
    vendorDocumentId: state.lastFetchedVendorDocumentId,
    select: state.setSelectedTechnicalCriteriaId,
  };
};

const ComplianceOverviewPanel = ({
  activeCriteriaTab,
  selectedDocumentId = null,
  onDocumentSelect,
  onDocumentClear,
}: ComplianceOverviewPanelProps) => {
  const accessToken = useTokenStore((state) => state.accessToken);
  // Both clause stores are read on every render; the tab decides which one is used.
  const prequalificationClauses = usePrequalificationCriteriaStore();
  const technicalClauses = useTechnicalCriteriaStore();
  const clauses =
    activeCriteriaTab === "prequalification" ? prequalificationClauses : technicalClauses;
  const technicalCriteria = clauses.technicalCriteria;
  const selectedTechnicalCriteriaId = clauses.selectedTechnicalCriteriaId;
  const technicalLoading = clauses.loading;
  const technicalError = clauses.error;
  const commercialCriteria = useCommercialCriteriaStore(
    (state) => state.commercialCriteria
  );
  const selectedCommercialCriteriaId = useCommercialCriteriaStore(
    (state) => state.selectedCommercialCriteriaId
  );
  const commercialLoading = useCommercialCriteriaStore((state) => state.loading);
  const commercialError = useCommercialCriteriaStore((state) => state.error);
  const updateManualCommercialCriteriaScrutiny = useCommercialCriteriaStore(
    (state) => state.updateManualCommercialCriteriaScrutiny
  );
  const previewUrlsByFilePath = useCriteriaViewStore(
    (state) => state.previewUrlsByFilePath
  );
  const previewLoadingByFilePath = useCriteriaViewStore(
    (state) => state.previewLoadingByFilePath
  );
  const previewErrorsByFilePath = useCriteriaViewStore(
    (state) => state.previewErrorsByFilePath
  );
  const fetchCriteriaPreviewByFilePath = useCriteriaViewStore(
    (state) => state.fetchCriteriaPreviewByFilePath
  );
  const prequalificationPassFail = usePassAndFailPrequalificationCriteriaStore();
  const technicalPassFail = usePassAndFailTechnicalCriteriaStore();
  const passFail =
    activeCriteriaTab === "prequalification" ? prequalificationPassFail : technicalPassFail;
  const statusesByTechnicalCriteriaId = passFail.statusesByTechnicalCriteriaId;
  const updateManualTechnicalCriteriaScrutiny =
    passFail.updateManualTechnicalCriteriaScrutiny;
  const setManualTechnicalCriteriaScrutinyStatus =
    passFail.setManualTechnicalCriteriaScrutinyStatus;
  const clearManualTechnicalCriteriaScrutinyStatus =
    passFail.clearManualTechnicalCriteriaScrutinyStatus;
  const setManualTechnicalCriteriaStatus = clauses.setManualTechnicalCriteriaStatus;
  const isClauseTab = activeCriteriaTab !== "commercial";
  const loading = isClauseTab ? technicalLoading : commercialLoading;
  const error = isClauseTab ? technicalError : commercialError;
  const criteria: SelectedCriteria | null =
    isClauseTab
      ? technicalCriteria.find(
          (item) =>
            String(item.technicalCriteriaId) === selectedTechnicalCriteriaId
        ) ?? getSelectedTechnicalCriteria(activeCriteriaTab)
      : commercialCriteria.find(
          (item) =>
            String(item.commercialCriteriaId) === selectedCommercialCriteriaId
        ) ?? getSelectedCommercialCriteria();
  const evidenceDocuments = useMemo(
    () =>
      (criteria?.documents ?? []).map((document, index): EvidenceDocument => {
        const filePath = document.extractedDocumentPaths ?? "";
        const normalizedFilePath = getNormalizedFilePath(filePath);
        const contentType = getContentTypeFromPath(filePath);
        const previewUrl = previewUrlsByFilePath[normalizedFilePath] ?? "";
        const previewError = previewErrorsByFilePath[normalizedFilePath] ?? "";

        return {
          id:
            document.technicalCriteriaWiseDocumentId ??
            document.commercialCriteriaWiseDocumentId ??
            `${getCriteriaItemId(criteria) || "criteria"}-${index}`,
          name:
            document.extractedDocumentName || document.documentName || "Document",
          filePath,
          previewUrl,
          previewLoading:
            Boolean(previewLoadingByFilePath[normalizedFilePath]) ||
            Boolean(
              filePath &&
                canPreviewDocument(contentType) &&
                !previewUrl &&
                !previewError
            ),
          previewError,
          contentType,
          status: getDocumentReviewStatus(document),
        };
      }),
    [
      criteria,
      previewErrorsByFilePath,
      previewLoadingByFilePath,
      previewUrlsByFilePath,
    ]
  );
  const selectedEvidenceDocumentId = evidenceDocuments.some(
    (document) => document.id === selectedDocumentId
  )
    ? selectedDocumentId
    : evidenceDocuments[0]?.id ?? null;
  const approvedCount = evidenceDocuments.filter(
    (document) => document.status === "approved"
  ).length;
  const rejectedCount = evidenceDocuments.filter(
    (document) => document.status === "rejected"
  ).length;
  const notFoundCount = (criteria?.documents ?? []).filter((document) =>
    `${document.extractedDocumentStatus ?? ""} ${document.extractedDocumentPaths ?? ""}`
      .toLowerCase()
      .includes("missing")
  ).length;
  const activeTechnicalCriteriaId =
    !isClauseTab ||
    !criteria ||
    !("technicalCriteriaId" in criteria) ||
    criteria.technicalCriteriaId === undefined
      ? ""
      : String(criteria.technicalCriteriaId);
  const activeCommercialCriteriaId =
    activeCriteriaTab !== "commercial" ||
    !criteria ||
    !("commercialCriteriaId" in criteria) ||
    criteria.commercialCriteriaId == null
      ? ""
      : String(criteria.commercialCriteriaId);
  const activeCriteriaId = activeTechnicalCriteriaId || activeCommercialCriteriaId;
  const manualCriteriaStatus =
    statusesByTechnicalCriteriaId[activeTechnicalCriteriaId] ??
    criteria?.manuallyPqScrutinyStatus;
  const pendingTechnicalStatus =
    passFail.pendingStatusByTechnicalCriteriaId[activeTechnicalCriteriaId];
  const pendingCommercialStatus = useCommercialCriteriaStore((state) =>
    state.pendingStatusByCommercialCriteriaId.get(activeCommercialCriteriaId)
  );
  const pendingCriteriaStatus = isClauseTab
    ? pendingTechnicalStatus
    : pendingCommercialStatus;
  const isUpdatingCriteria = pendingCriteriaStatus !== undefined;
  const criteriaStatus = getStatusKind(criteria?.aiResult);
  const criteriaTitle = criteria
    ? [criteria.clauseNo, criteria.title].filter(Boolean).join(" - ")
    : "";
  const criteriaRequirement = criteria?.requirement ?? "";
  const statusReason =
    criteria?.reason ||
    "All required supporting documents are approved and successfully mapped to this criterion.";
  const activeOverrideStatus =
    getOverrideStatusFromManualStatus(manualCriteriaStatus) ??
    getOverrideStatusFromComplianceStatus(criteriaStatus);

  const handleCriteriaStatusUpdate = async (
    status: ManualTechnicalCriteriaStatus
  ) => {
    if (!activeCriteriaId || isUpdatingCriteria) return;

    const reviewedSelection = getCriteriaSelection(activeCriteriaTab);
    const advanceAfterApproval = () => {
      if (status !== "APPROVED") return;

      const selection = getCriteriaSelection(activeCriteriaTab);
      if (
        selection.vendorDocumentId !== reviewedSelection.vendorDocumentId ||
        selection.selectedId !== reviewedSelection.selectedId
      ) {
        return;
      }

      const reviewedIndex = selection.items.findIndex(
        (item) => getCriteriaItemId(item) === activeCriteriaId
      );
      if (reviewedIndex === -1) return;

      const nextItem = selection.items.slice(reviewedIndex + 1).find(getCriteriaItemId);
      if (nextItem) selection.select(getCriteriaItemId(nextItem));
    };

    if (activeCriteriaTab === "commercial") {
      try {
        const message = await updateManualCommercialCriteriaScrutiny(
          activeCommercialCriteriaId,
          status,
          accessToken
        );
        if (message !== undefined) {
          if (message) showSonnerToastMassage("success", message);
          advanceAfterApproval();
        }
      } catch (error) {
        showSonnerToastMassage(
          "error",
          error instanceof Error
            ? error.message
            : "Failed to update commercial criteria status"
        );
      }
      return;
    }

    const previousStatus = manualCriteriaStatus;

    setManualTechnicalCriteriaScrutinyStatus(activeTechnicalCriteriaId, status);
    setManualTechnicalCriteriaStatus(activeTechnicalCriteriaId, status);

    try {
      const result = await updateManualTechnicalCriteriaScrutiny(
        activeTechnicalCriteriaId,
        status,
        accessToken
      );

      showSonnerToastMassage(
        "success",
        result.message ??
          `${clauseLabel(activeCriteriaTab)} criteria status updated successfully`
      );
      advanceAfterApproval();
    } catch (error) {
      if (previousStatus === "APPROVED" || previousStatus === "REJECTED") {
        setManualTechnicalCriteriaScrutinyStatus(
          activeTechnicalCriteriaId,
          previousStatus
        );
        setManualTechnicalCriteriaStatus(activeTechnicalCriteriaId, previousStatus);
      } else {
        clearManualTechnicalCriteriaScrutinyStatus(activeTechnicalCriteriaId);
        setManualTechnicalCriteriaStatus(activeTechnicalCriteriaId, "");
      }

      showSonnerToastMassage(
        "error",
        error instanceof Error
          ? error.message
          : `Failed to update ${clauseLabel(activeCriteriaTab).toLowerCase()} criteria status`
      );
    }
  };

  useEffect(() => {
    evidenceDocuments.forEach((document) => {
      if (
        !document.filePath ||
        !document.contentType ||
        !canPreviewDocument(document.contentType)
      ) {
        return;
      }

      fetchCriteriaPreviewByFilePath(document.filePath, accessToken);
    });
  }, [accessToken, evidenceDocuments, fetchCriteriaPreviewByFilePath]);

  useEffect(() => {
    const selectedDocumentExists = evidenceDocuments.some(
      (document) => document.id === selectedDocumentId
    );

    if (selectedDocumentExists) return;

    const firstDocument = evidenceDocuments[0];

    if (firstDocument) {
      onDocumentSelect?.(firstDocument);
      return;
    }

    onDocumentClear?.();
  }, [
    evidenceDocuments,
    onDocumentClear,
    onDocumentSelect,
    selectedDocumentId,
  ]);

  return (
    <aside className={styles.overviewPanel} aria-label="Compliance overview">
      <header className={styles.panelHeader}>
        <h2>Overview</h2>
      </header>

      <div className={styles.panelBody}>
        {loading ? (
          <p className={styles.panelState}>Loading criteria...</p>
        ) : error ? (
          <p className={styles.panelState}>{error}</p>
        ) : !criteria ? (
          <p className={styles.panelState}>No criteria selected</p>
        ) : (
          <>
            <section className={styles.criteriaSection}>
              <span className={`${styles.sectionLabel} ${styles.criteriaLabel}`}>
                Criteria
              </span>
              <h3 title={criteriaTitle}>{criteriaTitle}</h3>
              <ExpandableText
                key={`${activeCriteriaTab}-${activeCriteriaId || criteriaTitle}`}
                text={criteriaRequirement}
              />
            </section>

            <section className={styles.statusSection}>
              <span className={styles.sectionLabel}>Status</span>

              <div className={styles.aiResultCard}>
                <h3>
                  <i className="pi pi-sparkles" aria-hidden="true" />
                  AI Result
                </h3>
                <div
                  className={`${styles.aiResultStatus} ${
                    criteriaStatus === "rejected" ? styles.failedStatus : ""
                  } ${
                    criteriaStatus === "partial" ? styles.partialStatus : ""
                  }`}
                >
                  <img src={getStatusIcon(criteriaStatus)} alt="" aria-hidden="true" />
                  <span title={getStatusLabel(criteriaStatus)}>
                    {getStatusLabel(criteriaStatus)}
                  </span>
                </div>
              </div>

              <h3 className={styles.reasonLabel}>Reason</h3>
              <p className={styles.statusNote} title={statusReason}>
                {statusReason}
              </p>
            </section>

            <div className={styles.overrideBlock}>
              <span className={styles.sectionLabel}>Override?</span>
              <div className={styles.overrideActions}>
                <AppButton
                  type="button"
                  className={`${styles.passButton} ${
                    activeOverrideStatus === "pass"
                      ? styles.activeOverrideButton
                      : ""
                  }`}
                  label="Pass"
                  icon={<i className="pi pi-check" aria-hidden="true" />}
                  iconPos="left"
                  ariaPressed={activeOverrideStatus === "pass"}
                  loading={pendingCriteriaStatus === "APPROVED"}
                  disabled={
                    !activeCriteriaId || isUpdatingCriteria
                  }
                  onClick={() =>
                    handleCriteriaStatusUpdate("APPROVED")
                  }
                />
                <AppButton
                  type="button"
                  className={`${styles.failButton} ${
                    activeOverrideStatus === "fail"
                      ? styles.activeOverrideButton
                      : ""
                  }`}
                  label="Fail"
                  icon={<i className="pi pi-times" aria-hidden="true" />}
                  iconPos="left"
                  ariaPressed={activeOverrideStatus === "fail"}
                  loading={pendingCriteriaStatus === "REJECTED"}
                  disabled={
                    !activeCriteriaId || isUpdatingCriteria
                  }
                  onClick={() =>
                    handleCriteriaStatusUpdate("REJECTED")
                  }
                />
              </div>
            </div>

            <section className={styles.documentSection}>
              <span className={styles.sectionLabel}>Document</span>

              <div className={styles.summaryStrip}>
                <div className={styles.summaryItem}>
                  <strong>{String(approvedCount).padStart(2, "0")}</strong>
                  <span>Approved</span>
                </div>
                <div className={styles.summaryItem}>
                  <strong>{String(rejectedCount).padStart(2, "0")}</strong>
                  <span>Rejected</span>
                </div>
                <div className={styles.summaryItem}>
                  <strong>{String(notFoundCount).padStart(2, "0")}</strong>
                  <span>Not Found</span>
                </div>
              </div>

              <div className={styles.documentGrid}>
                {evidenceDocuments.length ? (
                  evidenceDocuments.map((document, index) => (
                    <EvidenceDocumentCard
                      document={document}
                      index={index}
                      isSelected={selectedEvidenceDocumentId === document.id}
                      key={document.id}
                      onSelect={onDocumentSelect}
                    />
                  ))
                ) : (
                  <p className={styles.panelState}>No documents found</p>
                )}
              </div>
            </section>

          </>
        )}
      </div>
    </aside>
  );
};

export default ComplianceOverviewPanel;

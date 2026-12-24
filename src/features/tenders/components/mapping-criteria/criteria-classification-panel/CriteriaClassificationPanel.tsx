import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";

import cancelIcon from "@/assets/images/svg/cancel-icon.svg";
import currectIcon from "@/assets/images/svg/currect-icon.svg";
import flagIcon from "@/assets/images/svg/flag.svg";
import {
  usePrequalificationCriteriaStore,
  useTechnicalCriteriaStore,
} from "../../../services/criteria/technicalCriteria";
import { useCommercialCriteriaStore } from "../../../services/bidders/commercialCriteriaStore";
import { useBidderHistoryStore } from "../../../services/bidders/bidderHistoryStore";
import styles from "./CriteriaClassificationPanel.module.scss";
import CriteriaTabs, { type CriteriaViewTab } from "./CriteriaTabs";

type CriteriaStatus = "approved" | "rejected" | "partial";

export type CriteriaSource = "prequalification" | "technical" | "commercial";

const sourceLabel: Record<CriteriaSource, string> = {
  prequalification: "pre-qualification",
  technical: "technical",
  commercial: "commercial",
};

interface CriteriaItem {
  id: number | string;
  title: string;
  description: string;
  status: CriteriaStatus;
}

interface CriteriaClassificationPanelProps {
  source: CriteriaSource;
  onTabChange: (tab: CriteriaViewTab) => void;
}

const getText = (
  record: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = ""
) => {
  if (!record) return fallback;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};


const getCriteriaStatus = (
  manuallyPqScrutinyStatus?: string | null,
  aiResult?: string | null
): CriteriaStatus => {
  const manualStatus = manuallyPqScrutinyStatus?.toLowerCase() ?? "";

  if (manualStatus.includes("approved")) return "approved";
  if (manualStatus.includes("rejected")) return "rejected";
  if (manualStatus.includes("flag") || manualStatus.includes("partial")) {
    return "partial";
  }

  const status = (aiResult ?? "").toLowerCase();

  if (status.includes("partial") || status.includes("flag")) return "partial";

  if (
    status.includes("reject") ||
    status.includes("fail") ||
    status.includes("not fulfilled") ||
    status.includes("missing")
  ) {
    return "rejected";
  }

  return "approved";
};

const getStatusIcon = (status: CriteriaStatus) =>
  status === "rejected"
    ? cancelIcon
    : status === "partial"
      ? flagIcon
      : currectIcon;

const CriteriaClassificationPanel = ({
  source,
  onTabChange,
}: CriteriaClassificationPanelProps) => {
  const criteriaListRef = useRef<HTMLDivElement>(null);
  const selectedRowRef = useRef<HTMLButtonElement>(null);
  const [searchParams] = useSearchParams();
  const vendorDocumentId = searchParams.get("vendorDocumentId");
  const routeFileName = searchParams.get("fileName")?.trim() ?? "";
  const uploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.uploadedBiddersSummary
  );
  // Every store is read on every render; the source decides which one is shown.
  const prequalification = usePrequalificationCriteriaStore();
  const technical = useTechnicalCriteriaStore();
  const commercial = useCommercialCriteriaStore();
  const clauses = source === "prequalification" ? prequalification : technical;
  const selectedCriteriaId =
    source === "commercial"
      ? commercial.selectedCommercialCriteriaId
      : clauses.selectedTechnicalCriteriaId;
  const selectCriteria = (id: number | string) =>
    source === "commercial"
      ? commercial.setSelectedCommercialCriteriaId(id)
      : clauses.setSelectedTechnicalCriteriaId(id);
  const loading = source === "commercial" ? commercial.loading : clauses.loading;
  const error = source === "commercial" ? commercial.error : clauses.error;
  const label = sourceLabel[source];
  const toItem = (
    id: number | string,
    criteria: {
      clauseNo?: string | null;
      title?: string | null;
      requirement?: string | null;
      aiResult?: string | null;
      manuallyPqScrutinyStatus?: string | null;
    }
  ): CriteriaItem => ({
    id,
    title:
      [criteria.clauseNo, criteria.title].filter(Boolean).join(" - ") ||
      `${label[0].toUpperCase()}${label.slice(1)} criterion`,
    description: criteria.requirement ?? "",
    status: getCriteriaStatus(criteria.manuallyPqScrutinyStatus, criteria.aiResult),
  });
  const criteriaList: CriteriaItem[] =
    source === "commercial"
      ? commercial.commercialCriteria.map((criteria, index) =>
          toItem(criteria.commercialCriteriaId ?? index, criteria)
        )
      : clauses.technicalCriteria.map((criteria, index) =>
          toItem(criteria.technicalCriteriaId ?? index, criteria)
        );

  useEffect(() => {
    const list = criteriaListRef.current;
    const row = selectedRowRef.current;
    if (!list || !row) return;

    const listBounds = list.getBoundingClientRect();
    const rowBounds = row.getBoundingClientRect();
    if (rowBounds.top < listBounds.top) {
      list.scrollTop += rowBounds.top - listBounds.top;
    } else if (rowBounds.bottom > listBounds.bottom) {
      list.scrollTop += rowBounds.bottom - listBounds.bottom;
    }
  }, [selectedCriteriaId]);

  const uploadedBidder = uploadedBiddersSummary.find((bidder) => {
    const bidderRecord = bidder as Record<string, unknown>;
    const bidderVendorDocumentId =
      bidderRecord.vendorDocumentId ??
      bidderRecord.vendorId ??
      bidderRecord.bidderId ??
      bidderRecord.id;

    return String(bidderVendorDocumentId) === vendorDocumentId;
  }) as Record<string, unknown> | undefined;
  const headerBidderName =
    getText(
      uploadedBidder,
      ["vendorCompanyName", "companyName", "vendorName", "bidderName"],
      ""
    ) ||
    routeFileName ||
    getText(
      uploadedBidder,
      ["fileName", "uploadedFileName", "originalFileName"],
      "Document"
    );
  return (
    <aside className={styles.criteriaPanel} aria-label="Criteria classification">
      <header className={styles.bidderHeader}>
        <div>
          <h2 title={headerBidderName}>{headerBidderName}</h2>
        </div>
      </header>

      <section className={styles.classificationContent}>
        <h3>Criteria Classification</h3>

        <CriteriaTabs
          activeTab={source === "commercial" ? "commercial" : "marking"}
          onTabChange={onTabChange}
        />

        <div className={styles.criteriaList} ref={criteriaListRef}>
          {loading && (
            <p className={styles.criteriaState}>
              Loading {label} criteria...
            </p>
          )}
          {!loading && error && <p className={styles.criteriaState}>{error}</p>}
          {!loading && !error && !criteriaList.length && (
            <p className={styles.criteriaState}>No criteria found</p>
          )}
          {!loading &&
            !error &&
            criteriaList.map((criteria) => (
              <button
                className={`${styles.criteriaRow} ${
                  String(criteria.id) === selectedCriteriaId
                    ? styles.selectedCriteriaRow
                    : ""
                } ${
                  String(criteria.id) === selectedCriteriaId &&
                  criteria.status === "approved"
                    ? styles.selectedApprovedCriteriaRow
                    : ""
                } ${
                  String(criteria.id) === selectedCriteriaId &&
                  criteria.status === "rejected"
                    ? styles.selectedRejectedCriteriaRow
                    : ""
                } ${
                  String(criteria.id) === selectedCriteriaId &&
                  criteria.status === "partial"
                    ? styles.selectedPartialCriteriaRow
                    : ""
                }`}
                type="button"
                key={criteria.id}
                ref={String(criteria.id) === selectedCriteriaId ? selectedRowRef : undefined}
                aria-current={String(criteria.id) === selectedCriteriaId || undefined}
                title={`${criteria.title}${
                  criteria.description ? `\n${criteria.description}` : ""
                }`}
                onClick={() => selectCriteria(criteria.id)}
              >
                <img
                  className={styles.statusIcon}
                  src={getStatusIcon(criteria.status)}
                  alt=""
                  aria-hidden="true"
                />
                <span className={styles.criteriaText}>
                  <span className={styles.criteriaTitle} title={criteria.title}>
                    {criteria.title}
                  </span>
                  <span title={criteria.description}>{criteria.description}</span>
                </span>
              </button>
            ))}
        </div>

        <div className={styles.statusLegend} aria-label="Criteria status legend">
          <span className={styles.legendItem}>
            <img src={currectIcon} alt="" aria-hidden="true" />
            <span>Met</span>
          </span>
          <span className={styles.legendItem}>
            <img src={cancelIcon} alt="" aria-hidden="true" />
            <span>Not Met</span>
          </span>
          <span className={styles.legendItem}>
            <img src={flagIcon} alt="" aria-hidden="true" />
            <span>Need Review</span>
          </span>
        </div>
      </section>
    </aside>
  );
};

export default CriteriaClassificationPanel;

import type { FinalBidderDecisionModalProps } from "@/features/tenders/types/FinalBidderDecisionModal.type";
import { useSearchParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

import currectIcon from "@/assets/images/svg/currect-icon.svg";
import AppButton from "../../shared/appbutton/AppButton";
import Modal from "../../shared/modal/Modal";
import { useTokenStore } from '@/store/tokenStore';
import { showSonnerToastMassage } from "../../shared/sonner-toast-massage/toastMassageService";
import {
  getRequiredPqDocumentProgress,
  usePqDocumentListStore,
} from "../../../services/pq-scrutiny/pqDocumentListStore";
import { useBidderScorecardStore } from "../../../services/bidders/bidderScorecardStore";
import { useCommercialCriteriaStore } from "../../../services/bidders/commercialCriteriaStore";
import {
  type FinalBidderDecisionStatus,
  useFinalBidderDecisionStore,
} from "../../../services/bidders/finalBidderDecisionState";
import styles from "./FinalBidderDecisionModal.module.scss";
import { useScoring } from "../../scorecard/useScoring";
import { methods, technicalTotal } from "../../scorecard/scoringTypes";

const decisionLabels: Record<FinalBidderDecisionStatus, string> = {
  QUALIFY: "Qualified",
  DISQUALIFY: "Disqualified",
};

const getRecord = (
  record: Record<string, unknown> | null | undefined,
  key: string
) => {
  const value = record?.[key];

  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
};

const getNumber = (
  record: Record<string, unknown> | null | undefined,
  keys: string[]
) => {
  if (!record) return null;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }

  return null;
};

const FinalBidderDecisionModal = ({
  isOpen,
  vendorDocumentId,
  bidderName = "VC Builder PVT LTD",
  bidderSummary,
  onClose,
  onSubmitted,
}: FinalBidderDecisionModalProps) => {
  const accessToken = useTokenStore((state) => state.accessToken);
  const [searchParams] = useSearchParams();
  const tenderDocumentId = searchParams.get("tenderDocumentId");
  const bidderId = String(vendorDocumentId ?? "");
  const scoring = useScoring(isOpen ? tenderDocumentId : null).data;
  const marked = scoring?.bidders.find(
    (bidder) => String(bidder.vendorDocumentId) === bidderId
  );
  const scheme = scoring?.scheme;
  // Marks bear on this decision only where the locked method awards them.
  const schemeLocked = scoring?.stage === "TECHNICAL" || scoring?.stage === "PRICE";
  const usesMarks = scheme?.method ? methods[scheme.method].usesMarks : null;
  const marking = schemeLocked && usesMarks ? marked : undefined;
  const technicalMet = marking?.marks.filter((mark) => mark.status === "MET").length ?? 0;
  const threshold = schemeLocked ? scheme?.minimumMarks : null;
  const belowGate = marking?.passed === false;
  const toReview = scoring?.stage === "TECHNICAL" ? (marking?.toReview ?? 0) : 0;
  const {
    pqDocuments,
    loadedVendorDocumentId,
    loading: pqLoading,
    fetchReadyToReviewPQScrutinyData,
  } = usePqDocumentListStore();
  const scorecardClauses = useBidderScorecardStore((state) =>
    state.tenderDocumentId === tenderDocumentId
      ? state.bidders.find((bidder) => String(bidder.vendorDocumentId) === bidderId)?.clauses
      : undefined
  );
  const commercial = useCommercialCriteriaStore();
  const loading = useFinalBidderDecisionStore((state) => state.loading);
  const updateFinalBidderDecision = useFinalBidderDecisionStore(
    (state) => state.updateFinalBidderDecision
  );
  const [decision, setDecision] =
    useState<FinalBidderDecisionStatus>("QUALIFY");
  const [step, setStep] = useState<"summary" | "comment">("summary");
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState("");
  const pqProgress = useMemo(() => {
    const pqSummary = getRecord(bidderSummary, "vendorPqScrutinySummary");
    const total = getNumber(pqSummary, ["totalCriteria", "totalDocuments", "totalCount"]);
    const approved = getNumber(pqSummary, ["manualApprovedCount"]);
    const progress = loadedVendorDocumentId === bidderId || total === 0
      ? getRequiredPqDocumentProgress(
          loadedVendorDocumentId === bidderId ? pqDocuments : [],
          scorecardClauses ?? []
        )
      : null;
    // Older records only report the officer's approval totals for documents in PQ Scrutiny.
    return progress ?? (total && approved !== null
      ? { approvedCount: approved, requiredCount: total }
      : null);
  }, [bidderId, bidderSummary, loadedVendorDocumentId, pqDocuments, scorecardClauses]);
  const pqEligible = pqProgress && pqProgress.approvedCount === pqProgress.requiredCount;

  const commercialSummary = getRecord(bidderSummary, "commercialCriteriaSummary");
  const hasLiveCommercial =
    commercial.lastFetchedVendorDocumentId === bidderId && !commercial.loading && !commercial.error;
  const commercialTotal = hasLiveCommercial
    ? commercial.commercialCriteria.length
    : getNumber(commercialSummary, ["totalCriteria", "totalCount"]);
  const commercialMet = hasLiveCommercial
    ? commercial.commercialCriteria.filter(
        (criterion) => /^approved?$/i.test(criterion.manuallyPqScrutinyStatus?.trim() ?? "")
      ).length
    : getNumber(commercialSummary, ["manualApprovedCount", "approvedCount"]);

  useEffect(() => {
    if (isOpen && bidderId) {
      fetchReadyToReviewPQScrutinyData(bidderId, accessToken, { force: true });
    }
  }, [accessToken, bidderId, fetchReadyToReviewPQScrutinyData, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    setDecision("QUALIFY");
    setStep("summary");
    setComment("");
    setCommentError("");
  }, [isOpen]);

  const handleDecisionSelect = (nextDecision: FinalBidderDecisionStatus) => {
    setDecision(nextDecision);
    setCommentError("");
    setStep("comment");
  };

  const handleSubmit = async () => {
    const trimmedComment = comment.trim();

    if (!trimmedComment) {
      setCommentError("Comments are required");
      return;
    }

    if (!vendorDocumentId) {
      showSonnerToastMassage("error", "Vendor document id not found");
      return;
    }

    try {
      const result = await updateFinalBidderDecision(
        vendorDocumentId,
        decision,
        trimmedComment,
        accessToken
      );

      showSonnerToastMassage(
        "success",
        result.message ?? "Final bidder decision submitted successfully"
      );
      onClose();
      onSubmitted?.();
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error
          ? error.message
          : "Failed to submit final bidder decision"
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title="Final Bidder Decision"
      onClose={onClose}
      className={`${styles.decisionModal} ${
        step === "summary" ? styles.summaryModal : styles.commentModal
      }`}
      bodyClassName={styles.decisionModalBody}
      hideHeader
    >
      <div className={styles.modalContent}>
        <header className={styles.header}>
          <h2>Final Bidder Decision</h2>
          <p className={styles.bidderLine}>{bidderName}</p>
        </header>

        {step === "summary" ? (
          <>
            <section className={styles.summaryBlock}>
              <h3>Evaluation Summary</h3>
              <div className={styles.summaryRows}>
                <div className={styles.summaryRow}>
                  <span>AI Document Verification</span>
                  <strong className={styles.completedMeta}>
                    <i aria-hidden="true" /> Completed
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>Criteria Mapping</span>
                  <strong className={styles.completedMeta}>
                    <i aria-hidden="true" /> Completed
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>PQ Scrutiny</span>
                  {pqLoading ? (
                    <strong>Loading approvals…</strong>
                  ) : pqProgress ? (
                    <strong className={pqEligible ? styles.completedMeta : styles.failedMeta}>
                      <i aria-hidden="true" />
                      {`${pqProgress.approvedCount} / ${pqProgress.requiredCount} approved · ${pqEligible ? "Eligible" : "Not Eligible"}`}
                    </strong>
                  ) : (
                    <strong>Approvals unavailable</strong>
                  )}
                </div>
                <div className={styles.summaryRow}>
                  <span>Technical Criteria / Score</span>
                  <strong>
                    {marking && scheme
                      ? `${technicalMet} / ${scheme.criteria.length} met · ${marking.technical ?? "—"} / ${technicalTotal(scheme)} marks`
                      : usesMarks === false ? "Not applicable" : "Not marked yet"}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>Commercial Criteria</span>
                  {commercialMet !== null && commercialTotal !== null ? (
                    <strong className={commercialMet === commercialTotal ? styles.completedMeta : styles.warningMeta}>
                      <i aria-hidden="true" />
                      {commercialMet} / {commercialTotal} met
                    </strong>
                  ) : (
                    <strong>Criteria unavailable</strong>
                  )}
                </div>
                <div className={styles.summaryRow}>
                  <span>Threshold</span>
                  <strong>
                    {usesMarks === false ? "Not applicable" : threshold ?? "Not set"}
                  </strong>
                </div>
                {marking && scheme && (
                  <>
                    <div className={styles.summaryRow}>
                      <span>Technical gate</span>
                      <strong
                        className={
                          belowGate
                            ? styles.failedMeta
                            : marking.passed
                              ? styles.completedMeta
                              : styles.warningMeta
                        }
                      >
                        <i aria-hidden="true" />{" "}
                        {belowGate ? "Not met" : marking.passed ? "Met" : "Marks incomplete"}
                      </strong>
                    </div>
                    <div className={styles.summaryRow}>
                      <span>Criteria needing review</span>
                      <strong
                        className={toReview ? styles.warningMeta : styles.completedMeta}
                      >
                        <i aria-hidden="true" /> {toReview}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </section>

            {toReview > 0 && (
              <p className={styles.commentError}>
                Clear the criteria marked for review under Technical before deciding.
              </p>
            )}

            <div className={styles.footerActions}>
              <AppButton
                type="button"
                label="Qualify"
                className={`${styles.decisionButton} ${
                  belowGate ? styles.ghostButton : styles.qualifyButton
                }`}
                disabled={toReview > 0}
                onClick={() => handleDecisionSelect("QUALIFY")}
              />
              <AppButton
                type="button"
                label="Disqualify"
                className={`${styles.decisionButton} ${styles.disqualifyButton}`}
                disabled={toReview > 0}
                onClick={() => handleDecisionSelect("DISQUALIFY")}
              />
            </div>
          </>
        ) : (
          <>
            <div className={styles.decisionActions}>
              <AppButton
                type="button"
                label="Qualify"
                className={`${styles.decisionButton} ${
                  decision === "QUALIFY" ? styles.qualifyButton : styles.ghostButton
                }`}
                ariaPressed={decision === "QUALIFY"}
                onClick={() => setDecision("QUALIFY")}
              />
              <AppButton
                type="button"
                label="Disqualify"
                className={`${styles.decisionButton} ${
                  decision === "DISQUALIFY"
                    ? styles.disqualifyButton
                    : styles.disqualifyGhostButton
                }`}
                ariaPressed={decision === "DISQUALIFY"}
                onClick={() => setDecision("DISQUALIFY")}
              />
            </div>

            {belowGate && decision === "QUALIFY" && (
              <p className={styles.commentError}>
                This bid is below the technical threshold. Give the reason for qualifying it.
              </p>
            )}

            <label className={styles.commentBlock}>
              <span>
                Comments <strong>*</strong>
              </span>
              <div
                className={`${styles.commentBox} ${
                  commentError ? styles.commentBoxError : ""
                }`}
              >
                <textarea
                  placeholder="Reason For Your Action"
                  value={comment}
                  required
                  aria-invalid={Boolean(commentError)}
                  onChange={(event) => {
                    setComment(event.target.value);
                    if (commentError) {
                      setCommentError("");
                    }
                  }}
                />
                <span
                  className={`${styles.statusChip} ${
                    decision === "DISQUALIFY" ? styles.disqualifiedChip : ""
                  }`}
                >
                  {decisionLabels[decision]}
                  {decision === "QUALIFY" && <img src={currectIcon} alt="" />}
                </span>
              </div>
              {commentError && (
                <small className={styles.commentError}>{commentError}</small>
              )}
            </label>

            <div className={styles.footerActions}>
              <AppButton
                type="button"
                label="Cancel"
                className={styles.cancelButton}
                disabled={loading}
                onClick={onClose}
              />
              <AppButton
                type="button"
                label="Submit"
                className={`${styles.submitButton} ${
                  loading ? styles.submitButtonLoading : ""
                }`}
                disabled={loading}
                loading={loading}
                onClick={handleSubmit}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default FinalBidderDecisionModal;

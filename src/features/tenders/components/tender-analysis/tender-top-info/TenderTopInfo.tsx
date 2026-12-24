import type { TenderTopInfoProps } from "@/features/tenders/types/TenderTopInfo.type";
import { useEffect, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { scheduleRequest } from '@/utils/scheduleRequest';

import AppButton from "../../shared/appbutton/AppButton";
import CustomSkeleton from "../../shared/appbutton/skeleton/CustomSkeleton";
import ReusableCard from "../../shared/card/ReusableCard";
import CustomStepper from "../../shared/custom-stepper/CustomStepper";
import { useTokenStore } from '@/store/tokenStore';
import { useTenderInfoStore } from "../../../services/tender/tenderInfoStore";

import styles from "./TenderTopInfo.module.scss";

const reviewSteps = [
  { id: 1, code: "BID_ANALYSIS", label: "Tender Analysis" },
  { id: 2, code: "BIDDER_ANALYSIS", label: "Bid Analysis" },
  { id: 3, code: "PQ_SCRUTINY", label: "PQ Scrutiny" },
  { id: 4, code: "CLOSING", label: "Closing" },
];

const formatEstimatedValue = (value?: string | number | null) => {
  if (value === null || value === undefined || value === "") return "-";

  return value;
};

const isCompletedStatus = (status?: string | null) => {
  if (!status) return false;

  const normalizedStatus = status.trim().toLowerCase();

  if (
    normalizedStatus.includes("pending") ||
    normalizedStatus.includes("progress") ||
    normalizedStatus.includes("incomplete") ||
    normalizedStatus.includes("not")
  ) {
    return false;
  }

  return (
    normalizedStatus.includes("complete") ||
    normalizedStatus.includes("closed") ||
    normalizedStatus.includes("success")
  );
};

const getWorkflowProgress = (
  tenderHeader: ReturnType<typeof useTenderInfoStore.getState>["tenderHeader"]
) => {
  const processingStage = Number(tenderHeader?.bidderProcessingStage);
  const stageProgress = Number.isFinite(processingStage) ? processingStage : 0;

  if (isCompletedStatus(tenderHeader?.closingStatus)) return reviewSteps.length;
  if (isCompletedStatus(tenderHeader?.pqScrutinyStatus)) {
    return Math.max(stageProgress, 3);
  }
  if (isCompletedStatus(tenderHeader?.bidderAnalysisStatus)) {
    return Math.max(stageProgress, 2);
  }
  if (isCompletedStatus(tenderHeader?.bidAnalysisStatus)) {
    return Math.max(stageProgress, 1);
  }

  return Math.min(Math.max(stageProgress, 0), reviewSteps.length);
};

const TenderTopInfo = ({
  className = "",
  compactOnNarrow = false,
  onBiddersClick,
}: TenderTopInfoProps) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accessToken = useTokenStore((state) => state.accessToken);
  const { tenderHeader, loading, fetchTenderHeader } = useTenderInfoStore();
  const tenderDocumentId =
    searchParams.get("tenderDocumentId") ?? tenderHeader?.tenderDocumentId;

  useEffect(() => {
    if (!tenderDocumentId) return;
    const controller = new AbortController();
    scheduleRequest(controller.signal, () => { void fetchTenderHeader(tenderDocumentId, accessToken); });
    return () => controller.abort();
  }, [accessToken, fetchTenderHeader, tenderDocumentId]);

  const wrapperClassName = [styles.tenderTopInfo, compactOnNarrow && styles.compact, className]
    .filter(Boolean)
    .join(" ");
  const metrics = [
    { id: "department", label: "Department", value: tenderHeader?.department },
    {
      id: "bidOpeningDate",
      label: "Tender Opening Date",
      value: tenderHeader?.bidOpeningDate,
    },
    {
      id: "estimatedValue",
      label: "Estimated Value",
      value: formatEstimatedValue(tenderHeader?.estimatedValue),
    },
  ];
  const workflowProgress = getWorkflowProgress(tenderHeader);
  const activeStep = Math.min(workflowProgress, reviewSteps.length - 1);
  const isCompleted = workflowProgress >= reviewSteps.length;
  const getBidReviewPath = () => {
    const params = new URLSearchParams(searchParams);

    if (tenderDocumentId && !params.has("tenderDocumentId")) {
      params.set("tenderDocumentId", String(tenderDocumentId));
    }

    if (tenderHeader?.extractedDataId && !params.has("extractedDataId")) {
      params.set("extractedDataId", String(tenderHeader.extractedDataId));
    }

    const queryString = params.toString();

    return queryString ? `/bid-review?${queryString}` : "/bid-review";
  };
  const handleInfoCardClick = () => {
    navigate(getBidReviewPath());
  };
  const handleInfoCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;

    event.preventDefault();
    handleInfoCardClick();
  };
  const handleBiddersButtonClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onBiddersClick?.();
  };

  return (
    <div className={wrapperClassName}>
      <ReusableCard
        className={`${styles.infoCard} ${styles.clickableInfoCard}`}
        role="button"
        tabIndex={0}
        ariaLabel="Open bid review"
        onClick={handleInfoCardClick}
        onKeyDown={handleInfoCardKeyDown}
      >
        <div className={styles.infoContent}>
          <div className={styles.tenderIdentity}>
            <span className={styles.documentIcon} aria-hidden="true">
              <i className="pi pi-file" />
            </span>

            <div className={styles.titleGroup}>
              <h2 title={String(tenderHeader?.buyerOrganisation ?? "")}>
                {loading ? (
                  <CustomSkeleton className={styles.titleSkeleton} />
                ) : (
                  tenderHeader?.buyerOrganisation || "-"
                )}
              </h2>
              <span>
                {loading ? (
                  <CustomSkeleton className={styles.codeSkeleton} />
                ) : (
                  tenderHeader?.bidNumber || "-"
                )}
              </span>
            </div>
          </div>

          <dl className={styles.metricsList}>
            {metrics.map(({ id, label, value }) => (
              <div className={styles.metricItem} key={id}>
                <dt>{label}</dt>
                <dd>
                  {loading ? (
                    <CustomSkeleton className={styles.valueSkeleton} />
                  ) : (
                    value || "-"
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <AppButton
            type="button"
            className={styles.biddersButton}
            label={
              <span className={styles.biddersContent}>
                <strong>
                  {loading ? (
                    <CustomSkeleton className={styles.bidderSkeleton} />
                  ) : (
                    String(tenderHeader?.bidderCount ?? 0).padStart(2, "0")
                  )}
                </strong>
                <span>Bid</span>
              </span>
            }
            ariaLabel={`${tenderHeader?.bidderCount ?? 0} bidders`}
            onClick={handleBiddersButtonClick}
          />
        </div>
      </ReusableCard>

      <ReusableCard className={styles.stepperCard}>
        <CustomStepper
          steps={reviewSteps}
          activeStep={activeStep}
          completed={isCompleted}
          layout="inline"
          className={styles.reviewStepper}
        />
      </ReusableCard>
    </div>
  );
};

export default TenderTopInfo;

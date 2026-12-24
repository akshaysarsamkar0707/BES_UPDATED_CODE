import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import bidderBoxIcon from "@/assets/images/svg/bidder-box.svg";
import AppButton from "../../shared/appbutton/AppButton";
import ClassicSizeSpinner from "../../shared/classic-spinner/ClassicSizeSpinner";
import Modal from "../../shared/modal/Modal";
import { useTokenStore } from '@/store/tokenStore';
import { getServerUploadProgress, useBidderHistoryStore } from "../../../services/bidders/bidderHistoryStore.ts";
import { useTenderInfoStore } from "../../../services/tender/tenderInfoStore";
import { usePqDocumentListStore } from "../../../services/pq-scrutiny/pqDocumentListStore";
import { useUploadBidderStore } from "../../../services/bidders/uploadBidder";
import { useBidderDeleteStore } from "../../../services/bidders/bidderDeleteStore";
import { showSonnerToastMassage } from "../../shared/sonner-toast-massage/toastMassageService";
import BidderCard from "../bidder-cards/BidderCard";
import BidScore from "../../scorecard/BidScore";
import { useBidScores } from "../../scorecard/useBidScores";
import { scorecardPath } from '../../scorecard/scorecard.utils';
import type { BidderCardStep } from "../bidder-cards/BidderCard";
import styles from "./BiddersListPanel.module.scss";

const getText = (
  bidder: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = "NA"
) => {
  if (!bidder) return fallback;

  for (const key of keys) {
    const value = bidder[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const getNumber = (
  bidder: Record<string, unknown> | null | undefined,
  keys: string[]
) => {
  if (!bidder) return null;

  for (const key of keys) {
    const value = bidder[key];

    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }

  return null;
};

const getRecord = (bidder: Record<string, unknown>, key: string) => {
  const value = bidder[key];

  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
};

const isCompleteStatus = (value: string) => {
  const normalizedValue = value.toLowerCase();

  return (
    normalizedValue.includes("approved") ||
    normalizedValue.includes("completed") ||
    normalizedValue.includes("complete")
  );
};

const getSafeNumber = (value: number | null) => value ?? 0;

const getBidderTenderId = (bidder: Record<string, unknown>) =>
  getText(
    bidder,
    [
      "tenderDocumentId",
      "tenderId",
      "tendorDocumentId",
      "tender_document_id",
    ],
    ""
  );

const getBidderSteps = (bidder: Record<string, unknown>): BidderCardStep[] => {
  const uploadCompleted =
    isCompleteStatus(getText(bidder, ["vendorUploadStatus", "currentStep"], ""));
  const pqSummary = getRecord(bidder, "vendorPqScrutinySummary");
  const aiApproved = getSafeNumber(getNumber(pqSummary, ["aiApprovedCount"]));
  const pqApproved = getSafeNumber(getNumber(pqSummary, ["manualApprovedCount"]));
  const pqTotal = getSafeNumber(getNumber(pqSummary, ["totalCriteria"]));
  const reviewStatus = getText(bidder, ["criteriaReviewStatus"], "PENDING").toUpperCase();

  return [
    {
      title: "AI Verification",
      progress: `${aiApproved}/${pqTotal}`,
      progressLabel: "Documents Approved",
      completed: uploadCompleted || Boolean(pqTotal && aiApproved >= pqTotal),
      tone: "success",
    },
    {
      title: "PQ Scrutiny",
      progress: `${pqApproved}/${pqTotal}`,
      progressLabel: "Completed",
      completed: uploadCompleted || Boolean(pqTotal && pqApproved >= pqTotal),
      tone: pqTotal && pqApproved < pqTotal ? "warning" : "success",
    },
    {
      title: "Criteria Review",
      progress: reviewStatus === "COMPLETED" ? "Completed" : reviewStatus === "IN_PROGRESS" ? "In progress" : "Pending",
      completed: reviewStatus === "COMPLETED",
      tone: reviewStatus === "COMPLETED" ? "success" : "warning",
    },
  ];
};

const hasBidderIdentity = (bidder: Record<string, unknown>) =>
  Boolean(
    getText(
      bidder,
      ["vendorDocumentId", "vendorId", "bidderId", "id", "bidderName", "vendorName"],
      ""
    )
  );

const isVisibleUploadedBidder = (
  bidder: Record<string, unknown>,
  currentTenderId: string
) => {
  const bidderTenderId = getBidderTenderId(bidder);
  const belongsToCurrentTender =
    !bidderTenderId || bidderTenderId === currentTenderId;

  if (!belongsToCurrentTender || !hasBidderIdentity(bidder)) {
    return false;
  }

  return true;
};

const getBidderCreatedTime = (bidder: Record<string, unknown>) => {
  const createdDate = getText(
    bidder,
    ["createdDate", "createdAt", "created_date", "uploadedDate", "uploadDate"],
    ""
  );
  const [datePart, timePart = ""] = createdDate.split(" ");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour = 0, minute = 0, second = 0] = timePart.split(":").map(Number);

  if (!day || !month || !year) {
    const fallbackDate = new Date(createdDate);

    return Number.isNaN(fallbackDate.getTime()) ? 0 : fallbackDate.getTime();
  }

  return new Date(year, month - 1, day, hour, minute, second).getTime();
};

// A row still marked in progress after this long was abandoned (for example by a
// server restart), so it is shown as before and can be deleted.
const staleProcessingMs = 6 * 60 * 60 * 1000;

const isProcessingOnServer = (bidder: Record<string, unknown>) => {
  const uploadStatus = getText(bidder, ["vendorUploadStatus"], "").toUpperCase();

  if (uploadStatus !== "QUEUED" && uploadStatus !== "PROCESSING") return false;

  const createdTime = getBidderCreatedTime(bidder);

  return !createdTime || Date.now() - createdTime < staleProcessingMs;
};

const getBidderStatus = (bidder: Record<string, unknown>): "extracting" | "ready" => {
  if (isProcessingOnServer(bidder)) return "extracting";

  const status = getText(
    bidder,
    ["status", "extractionStatus", "processingStatus", "bidderStatus"],
    "ready"
  ).toLowerCase();

  return status.includes("extract") || status.includes("process")
    ? "extracting"
    : "ready";
};

const normalizeSearchText = (value: string | number | null | undefined) =>
  String(value ?? "").trim().toLowerCase();

const matchesSearchText = (
  values: Array<string | number | null | undefined>,
  query: string
) => !query || values.some((value) => normalizeSearchText(value).includes(query));

const matchesUploadedBidderSearch = (
  bidder: Record<string, unknown>,
  tenderHeader: Record<string, unknown> | null | undefined,
  query: string
) =>
  matchesSearchText(
    [
      getText(bidder, ["vendorCompanyName", "bidderName", "vendorName", "name"], ""),
      getText(bidder, ["tenderNumber", "bidNumber", "tenderNo"], ""),
      getText(tenderHeader, ["bidNumber"], ""),
      getText(bidder, ["fileName", "uploadedFileName", "originalFileName"], ""),
      getText(
        bidder,
        ["createdDate", "createdAt", "created_date", "uploadedDate", "uploadDate"],
        ""
      ),
    ],
    query
  );

const BiddersListPanel = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchText, setSearchText] = useState("");
  const [deletingBidderId, setDeletingBidderId] = useState<string | null>(null);
  const [pendingDeleteBidder, setPendingDeleteBidder] =
    useState<Record<string, unknown> | null>(null);
  const accessToken = useTokenStore((state) => state.accessToken);
  const tenderHeader = useTenderInfoStore((state) => state.tenderHeader);
  const uploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.uploadedBiddersSummary
  );
  const historyTenderId = useBidderHistoryStore((state) => state.lastFetchedTenderDocumentId);
  const extractingBidders = useUploadBidderStore((state) => state.extractingBidders);
  const tenderDocumentId =
    searchParams.get("tenderDocumentId") ?? tenderHeader?.tenderDocumentId;
  const currentTenderId = tenderDocumentId ? String(tenderDocumentId) : "";
  const readyBidScoreKey = useMemo(() => {
    if (historyTenderId !== currentTenderId) return "";

    return uploadedBiddersSummary
      .filter((bidder) => {
        const uploadStatus = getText(bidder, ["vendorUploadStatus"], "").toUpperCase();
        return isVisibleUploadedBidder(bidder, currentTenderId)
          && getBidderStatus(bidder) === "ready"
          && !["QUEUED", "PROCESSING", "FAILED"].includes(uploadStatus);
      })
      .map((bidder) => getText(bidder, ["vendorDocumentId", "vendorId", "bidderId", "id"], ""))
      .filter(Boolean)
      .sort()
      .join(",");
  }, [currentTenderId, historyTenderId, uploadedBiddersSummary]);
  const figuresFor = useBidScores(readyBidScoreKey ? currentTenderId : null, accessToken, readyBidScoreKey);
  const activeExtractingBidders = useMemo(
    () =>
      extractingBidders.filter(
        (bidder) =>
          !bidder.completed &&
          Boolean(currentTenderId) &&
          bidder.tenderId === currentTenderId
      ),
    [currentTenderId, extractingBidders]
  );
  const normalizedSearchText = normalizeSearchText(searchText);
  const filteredActiveExtractingBidders = useMemo(
    () =>
      activeExtractingBidders.filter((bidder) =>
        matchesSearchText(
          [
            bidder.fileName,
            bidder.tenderNumber,
            bidder.stage,
            bidder.activity,
            ...(bidder.messages ?? []),
          ],
          normalizedSearchText
        )
      ),
    [activeExtractingBidders, normalizedSearchText]
  );
  const visibleUploadedBiddersSummary = useMemo(
    () =>
      uploadedBiddersSummary
        .filter((bidder) => {
          if (!isVisibleUploadedBidder(bidder, currentTenderId)) return false;

          const documentId = getText(bidder, ["vendorDocumentId"], "");
          return !activeExtractingBidders.some((upload) =>
            upload.vendorDocumentId
              ? upload.vendorDocumentId === documentId
              : isProcessingOnServer(bidder) && upload.fileName === bidder.fileName
          );
        })
        .filter((bidder) =>
          matchesUploadedBidderSearch(
            bidder as Record<string, unknown>,
            tenderHeader as Record<string, unknown> | null | undefined,
            normalizedSearchText
          )
        )
        .sort(
          (firstBidder, secondBidder) =>
            getBidderCreatedTime(secondBidder as Record<string, unknown>) -
            getBidderCreatedTime(firstBidder as Record<string, unknown>)
        ),
    [
      currentTenderId,
      activeExtractingBidders,
      normalizedSearchText,
      tenderHeader,
      uploadedBiddersSummary,
    ]
  );
  const fetchUploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.fetchUploadedBiddersSummary
  );
  const deleteBidder = useBidderDeleteStore((state) => state.deleteBidder);
  const fetchReadyToReviewPQScrutinyData = usePqDocumentListStore(
    (state) => state.fetchReadyToReviewPQScrutinyData
  );
  const openAiInAction = (bidderId?: string, vendorDocumentId?: string) => {
    const params = new URLSearchParams();

    if (tenderDocumentId) {
      params.set("tenderDocumentId", String(tenderDocumentId));
    }

    if (bidderId) params.set("bidderId", bidderId);
    if (vendorDocumentId) params.set("vendorDocumentId", vendorDocumentId);
    navigate(`/ai-in-action?${params.toString()}`);
  };
  const openCompareSheet = () => {
    const params = new URLSearchParams();

    if (tenderDocumentId) {
      params.set("tenderDocumentId", String(tenderDocumentId));
    }

    navigate(`/compare-sheet?${params.toString()}`);
  };

  const openScorecard = () => {
    navigate(scorecardPath(currentTenderId));
  };
  const openDocumentScrutiny = async (bidder: Record<string, unknown>) => {
    const params = new URLSearchParams();
    const vendorDocumentId = getText(
      bidder,
      ["vendorDocumentId", "vendorId", "bidderId", "id"],
      ""
    );
    const fileName = getText(
      bidder,
      ["fileName", "uploadedFileName", "originalFileName"],
      ""
    );
    const totalElapsed = getText(bidder, ["totalElapsed"], "");

    if (tenderDocumentId) {
      params.set("tenderDocumentId", String(tenderDocumentId));
    }

    if (fileName) {
      params.set("fileName", fileName);
    }

    if (totalElapsed) {
      params.set("totalElapsed", totalElapsed);
    }

    if (vendorDocumentId) {
      params.set("vendorDocumentId", vendorDocumentId);
      await fetchReadyToReviewPQScrutinyData(vendorDocumentId, accessToken, { force: true });
    }

    navigate(`/bidder-document-scrutiny?${params.toString()}`);
  };
  const requestDeleteBidder = (bidder: Record<string, unknown>) => {
    const vendorDocumentId = getText(
      bidder,
      ["vendorDocumentId", "vendorId", "bidderId", "id"],
      ""
    );

    if (!vendorDocumentId) {
      showSonnerToastMassage("error", "Vendor document id not found");
      return;
    }

    setPendingDeleteBidder(bidder);
  };
  const cancelDeleteBidder = () => {
    if (deletingBidderId) return;

    setPendingDeleteBidder(null);
  };
  const confirmDeleteBidder = async () => {
    if (!pendingDeleteBidder) return;

    const vendorDocumentId = getText(
      pendingDeleteBidder,
      ["vendorDocumentId", "vendorId", "bidderId", "id"],
      ""
    );

    if (!vendorDocumentId) {
      showSonnerToastMassage("error", "Vendor document id not found");
      setPendingDeleteBidder(null);
      return;
    }

    try {
      setDeletingBidderId(vendorDocumentId);
      const result = await deleteBidder(vendorDocumentId, accessToken);

      showSonnerToastMassage(
        "success",
        result.message ?? "Bidder deleted successfully"
      );

      if (currentTenderId) {
        await fetchUploadedBiddersSummary(currentTenderId, accessToken, true);
      }
      setPendingDeleteBidder(null);
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error ? error.message : "Failed to delete bidder"
      );
    } finally {
      setDeletingBidderId(null);
    }
  };

  const reloadBidders = useCallback(() => {
    if (!currentTenderId) return;

    const history = useBidderHistoryStore.getState();
    if (history.loading && history.lastFetchedTenderDocumentId === currentTenderId) return;

    void fetchUploadedBiddersSummary(currentTenderId, accessToken, true);
  }, [accessToken, currentTenderId, fetchUploadedBiddersSummary]);

  useEffect(() => {
    reloadBidders();
    window.addEventListener("online", reloadBidders);
    return () => window.removeEventListener("online", reloadBidders);
  }, [reloadBidders]);

  const connectionLost = useBidderHistoryStore((state) => state.connectionLost);
  const historyLoading = useBidderHistoryStore((state) => state.loading);

  return (
    <section className={styles.biddersPanel} aria-labelledby="uploaded-bidders-title">
      <div className={styles.panelHeader}>
        <div className={styles.titleGroup}>
          <h2 id="uploaded-bidders-title">Uploaded Bids</h2>
          <p>Upload a complete submission package for one or more bids.</p>
        </div>

        <div className={styles.panelTools}>
          <label className={styles.searchBox}>
            <i className="pi pi-search" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search bid..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </label>

          <button className={styles.filterButton} type="button" aria-label="Filter bidders">
            <i className="pi pi-sliders-h" aria-hidden="true" />
          </button>
          <button
            className={styles.filterButton}
            type="button"
            aria-label="Refresh bidders"
            title="Refresh bidders"
            disabled={!currentTenderId || historyLoading}
            onClick={reloadBidders}
          >
            <i className="pi pi-refresh" aria-hidden="true" />
          </button>

          <AppButton
            type="button"
            className={styles.compareButton}
            label="Scorecard"
            icon={<i className="pi pi-list-check" aria-hidden="true" />}
            iconPos="left"
            disabled={!currentTenderId}
            onClick={openScorecard}
          />

          <AppButton
            type="button"
            className={styles.compareButton}
            label="Compare Bid"
            icon={<i className="pi pi-chart-bar" aria-hidden="true" />}
            iconPos="left"
            disabled={!tenderDocumentId}
            onClick={openCompareSheet}
          />
        </div>
      </div>

      {connectionLost && (
        <p className={styles.connectionNotice} role="status">
          <i className="pi pi-wifi" aria-hidden="true" />
          Can't reach the server. Files it already received continue processing
          there, and this list updates when the connection returns.
        </p>
      )}

      {filteredActiveExtractingBidders.length > 0 || visibleUploadedBiddersSummary.length > 0 ? (
        <div className={styles.cardGrid}>
          {filteredActiveExtractingBidders.map((bidder) => (
            <BidderCard
              key={bidder.id}
              bidderName={bidder.fileName}
              tenderNumber={bidder.tenderNumber}
              status="extracting"
              currentStage={bidder.stage}
              currentActivity={bidder.activity}
              messages={bidder.messages}
              onClick={() => openAiInAction(bidder.id, bidder.vendorDocumentId)}
            />
          ))}

          {visibleUploadedBiddersSummary.map((bidder, index) => {
            const bidderRecord = bidder as Record<string, unknown>;
            const vendorDocumentId = getText(
              bidderRecord,
              ["vendorDocumentId", "vendorId", "bidderId", "id"],
              `bidder-${index}`
            );
            const processing = isProcessingOnServer(bidderRecord);
            const progress = getServerUploadProgress(bidder);

            return (
              <BidderCard
                key={vendorDocumentId}
                bidderName={getText(
                  bidderRecord,
                  ["vendorCompanyName", "bidderName", "vendorName", "name"],
                  isProcessingOnServer(bidderRecord)
                    ? getText(bidderRecord, ["fileName"], "NA")
                    : "NA"
                )}
                tenderNumber={getText(
                  bidderRecord,
                  ["tenderNumber", "bidNumber", "tenderNo"],
                  getText(
                    tenderHeader,
                    ["bidNumber"],
                    "NA"
                  )
                )}
                status={getBidderStatus(bidderRecord)}
                currentStage={progress.stage}
                currentActivity={progress.activity}
                onClick={processing ? () => openAiInAction(undefined, vendorDocumentId) : undefined}
                isRecent={index === 0}
                createdDate={getText(
                  bidderRecord,
                  ["createdDate", "createdAt", "created_date", "uploadedDate", "uploadDate"],
                  ""
                )}
                steps={getBidderSteps(bidderRecord)}
                estimatedTime={getText(
                  bidderRecord,
                  ["estimatedTime", "estimatedTimeRemaining"],
                  "15 mins"
                )}
                onReviewClick={
                  isProcessingOnServer(bidderRecord)
                    ? undefined
                    : () => {
                        void openDocumentScrutiny(bidderRecord);
                      }
                }
                onDeleteClick={
                  isProcessingOnServer(bidderRecord)
                    ? undefined
                    : () => {
                        requestDeleteBidder(bidderRecord);
                      }
                }
                isDeleting={deletingBidderId === vendorDocumentId}
                scores={
                  isProcessingOnServer(bidderRecord) ? undefined : (
                    <BidScore figures={(() => {
                      const figures = figuresFor(vendorDocumentId);
                      const marks = getNumber(bidderRecord, ["technicalAwardedMarks"]);
                      const outOf = getNumber(bidderRecord, ["technicalMarksOutOf"]);
                      if (!figures || figures.schemeLocked || figures.technical || marks === null || outOf === null) return figures;
                      return { ...figures, technical: {
                        marks: Math.round(marks * 100) / 100,
                        outOf: Math.round(outOf * 100) / 100,
                        minimum: null, passed: null, complete: bidderRecord.technicalMarksComplete === true,
                      } };
                    })()} />
                  )
                }
              />
            );
          })}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <img className={styles.emptyBoxIcon} src={bidderBoxIcon} alt="" />
          <strong>{normalizedSearchText ? "No matching bidder" : "No Bidder"}</strong>
          <span>{normalizedSearchText ? "Try another search" : "Uploaded Yet"}</span>
        </div>
      )}

      <Modal
        isOpen={Boolean(pendingDeleteBidder)}
        title="Delete bidder?"
        onClose={cancelDeleteBidder}
        className={styles.deleteModal}
        bodyClassName={styles.deleteModalBody}
      >
        <div className={styles.deleteConfirmation}>
          <div className={styles.deleteIconWrap}>
            <i className="pi pi-trash" aria-hidden="true" />
          </div>
          <p>
            Delete bidder "
            {getText(
              pendingDeleteBidder,
              ["vendorCompanyName", "bidderName", "vendorName", "name"],
              "this bidder"
            )}
            "?
          </p>
          <div className={styles.deleteActions}>
            <button
              type="button"
              className={styles.deleteNoButton}
              disabled={Boolean(deletingBidderId)}
              onClick={cancelDeleteBidder}
            >
              No
            </button>
            <button
              type="button"
              className={styles.deleteYesButton}
              disabled={Boolean(deletingBidderId)}
              onClick={() => {
                void confirmDeleteBidder();
              }}
            >
              {deletingBidderId ? <ClassicSizeSpinner color="white" /> : "Yes"}
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
};

export default BiddersListPanel;

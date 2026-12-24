import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "@/assets/fonts/primeicons/primeicons.css";
import { scheduleRequest } from '@/utils/scheduleRequest';

import bidderStreamIcon from "@/assets/images/svg/bidder-stream.svg";
import liveAnimation from "@/assets/images/gif/live-animation.gif";
import AppButton from "../../components/shared/appbutton/AppButton";
import ClassicSizeSpinner from "../../components/shared/classic-spinner/ClassicSizeSpinner";
import { readEventStream, useUploadBidderStore } from "../../services/bidders/uploadBidder";
import { getServerUploadProgress, useBidderHistoryStore } from "../../services/bidders/bidderHistoryStore";
import { useTokenStore } from '@/store/tokenStore';
import TenderTopInfo from "../../components/tender-analysis/tender-top-info/TenderTopInfo";
import { bidderListPath, documentScrutinyPath } from '../../components/bid-submissions/ai-in-action/ai-in-action.utils';
import styles from "./AiInAction.module.scss";

const stages = [
  "Reading Submitted Documents",
  "Document Scanning",
  "Data Extraction",
  "Technical Criteria",
  "Commercial Criteria",
];

const stageAliases: Record<string, string> = {
  "Extracting Data": "Data Extraction",
  Extracting: "Data Extraction",
};

const getDisplayStage = (stage: string) => stageAliases[stage] ?? stage;

const normalizeStageName = (stage: string) => getDisplayStage(stage).toLowerCase();

const getStageIndex = (stage: string, stages: string[]) => {
  const normalizedStage = normalizeStageName(stage);
  const index = stages.findIndex((item) =>
    normalizedStage.includes(normalizeStageName(item))
  );

  return index === -1 ? 0 : index;
};

const isFinalStreamActivity = (activity: string) =>
  activity.trim().toLowerCase() ===
  "processing completed using nim pipeline.";

const formatActivityText = (activity: string) =>
  activity
    .replace(/[\u2705\u2713\u2714\u2715\u2716\u2717\u274c]/g, "")
    .replace(/\s*\(\d+\s*\/\s*\d+\s*checks?\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const formatElapsed = (elapsed?: string) => {
  if (!elapsed) return "";

  const parts = elapsed.split(":");
  const seconds = Math.floor(Number.parseFloat(parts[parts.length - 1]) || 0);
  const precedingParts = parts
    .slice(0, -1)
    .map((part) => Number.parseInt(part, 10) || 0);
  const minutes = precedingParts.length > 1
    ? precedingParts.slice(-2).reduce((total, part) => total * 60 + part, 0)
    : precedingParts[0] ?? 0;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const formatTotalElapsed = (elapsed?: string) => {
  if (!elapsed) return "";

  const parts = elapsed.split(":");
  const seconds = Math.floor(Number.parseFloat(parts[parts.length - 1]) || 0);
  let hours = 0;
  let minutes = 0;

  if (parts.length >= 3) {
    hours = Number.parseInt(parts[parts.length - 3], 10) || 0;
    minutes = Number.parseInt(parts[parts.length - 2], 10) || 0;
  } else if (parts.length === 2) {
    const totalMinutes = Number.parseInt(parts[0], 10) || 0;
    hours = Math.floor(totalMinutes / 60);
    minutes = totalMinutes % 60;
  } else {
    const totalSeconds = Math.floor(Number.parseFloat(parts[0]) || 0);
    hours = Math.floor(totalSeconds / 3600);
    minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
  }

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

interface ReconnectedProgress {
  url: string;
  connected: boolean;
  stage: string;
  activities: Array<{ stage: string; message: string }>;
  finished?: "COMPLETED" | "FAILED";
}

const useReconnectedProgress = (url: string | null, accessToken: string | null) => {
  const [progress, setProgress] = useState<ReconnectedProgress>();

  useEffect(() => {
    if (!url) return;

    const controller = new AbortController();
    const { signal } = controller;
    let retryTimer: number | undefined;

    const connect = async () => {
      let retry = true;
      try {
        const headers = new Headers({ Accept: "text/event-stream" });
        if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

        const response = await fetch(url, { headers, signal });
        if (signal.aborted) return;

        retry = ![204, 401, 403, 404].includes(response.status);
        if (!response.ok || !response.headers.get("content-type")?.includes("text/event-stream")) return;

        setProgress((previous) => previous?.url === url
          ? { ...previous, connected: true }
          : { url, connected: true, stage: "", activities: [] });

        await readEventStream(response, ({ stage, activity, uploadFinished }) => {
          if (signal.aborted || (!stage && !activity && !uploadFinished)) return;
          if (uploadFinished) retry = false;

          setProgress((previous) => {
            const current = previous?.url === url ? previous : undefined;
            const nextStage = stage ?? current?.stage ?? stages[0];
            const activities = current?.activities ?? [];
            const last = activities.at(-1);
            return {
              url,
              connected: true,
              stage: nextStage,
              finished: uploadFinished ?? current?.finished,
              activities: activity && (activity !== last?.message || nextStage !== last?.stage)
                ? [...activities.slice(-29), { stage: nextStage, message: activity }]
                : activities,
            };
          });
        }, false);
      } catch {
        // Retry the progress request after a dropped connection.
      } finally {
        if (!signal.aborted) {
          setProgress((previous) => previous?.url === url ? { ...previous, connected: false } : previous);
          if (retry) retryTimer = window.setTimeout(() => void connect(), 3000);
        }
      }
    };

    scheduleRequest(signal, () => { void connect(); });
    return () => {
      controller.abort();
      window.clearTimeout(retryTimer);
    };
  }, [accessToken, url]);

  return progress?.url === url ? progress : undefined;
};

const AiInAction = () => {
  const navigate = useNavigate();
  const liveActivityListRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const bidderId = searchParams.get("bidderId");
  const vendorDocumentId = searchParams.get("vendorDocumentId");
  const tenderDocumentId = searchParams.get("tenderDocumentId");
  const currentTenderId = tenderDocumentId ? String(tenderDocumentId) : "";
  const extractingBidders = useUploadBidderStore((state) => state.extractingBidders);
  const accessToken = useTokenStore((state) => state.accessToken);
  const bidderHistory = useBidderHistoryStore((state) => state.uploadedBiddersSummary);
  const historyTenderId = useBidderHistoryStore((state) => state.lastFetchedTenderDocumentId);
  const historyError = useBidderHistoryStore((state) => state.error);
  const fetchBidderHistory = useBidderHistoryStore((state) => state.fetchUploadedBiddersSummary);
  const scopedExtractingBidders = currentTenderId
    ? extractingBidders.filter((bidder) => bidder.tenderId === currentTenderId)
    : extractingBidders;
  const activeBidder = bidderId || vendorDocumentId
    ? scopedExtractingBidders.find((bidder) =>
        bidder.id === bidderId || bidder.vendorDocumentId === vendorDocumentId
      )
    : scopedExtractingBidders[0];
  const serverBidder = vendorDocumentId && historyTenderId === currentTenderId
    ? bidderHistory.find((bidder) => String(bidder.vendorDocumentId) === vendorDocumentId)
    : undefined;
  const serverProgress = serverBidder ? getServerUploadProgress(serverBidder) : undefined;
  const recordedStatus = String(serverBidder?.vendorUploadStatus ?? "").toUpperCase();
  const usesServerProgress = !activeBidder && Boolean(vendorDocumentId);
  const progressUrl = usesServerProgress && tenderDocumentId && vendorDocumentId && recordedStatus !== "FAILED" && recordedStatus !== "COMPLETED"
    ? `${BASEURL}${API_ENDPOINTS.bidders.uploadProgress}/${encodeURIComponent(tenderDocumentId)}/${encodeURIComponent(vendorDocumentId)}`
    : null;
  const reconnectedProgress = useReconnectedProgress(progressUrl, accessToken);
  const serverStatus = reconnectedProgress?.finished ?? recordedStatus;
  const returnPath = bidderListPath(tenderDocumentId);
  const activeStage = activeBidder?.stage || reconnectedProgress?.stage || serverProgress?.stage || stages[0];
  const activeStageIndex = getStageIndex(activeStage, stages);
  const fileName = activeBidder?.fileName ?? String(serverBidder?.fileName ?? "Bidder document");
  const hasLiveStream = Boolean(activeBidder || reconnectedProgress?.connected);
  const isStreamCompleted = Boolean(activeBidder?.completed || serverStatus === "COMPLETED");
  const isStreamLive = hasLiveStream && !isStreamCompleted && serverStatus !== "FAILED";
  const reconnectedStageActivities = reconnectedProgress?.activities.reduce<Record<string, string[]>>(
    (activities, { stage, message }) => {
      const displayStage = stages[getStageIndex(stage, stages)];
      (activities[displayStage] ??= []).push(message);
      return activities;
    }, {}
  );
  const rawStageActivities = activeBidder?.stageActivities
    ?? (reconnectedProgress?.activities.length ? reconnectedStageActivities : undefined)
    ?? {
      [stages[activeStageIndex]]: activeBidder?.messages?.length
        ? activeBidder.messages
        : [activeBidder?.activity ?? serverProgress?.activity ?? "Waiting for stream activity"],
    };
  const stageActivities = Object.entries(rawStageActivities).reduce<
    Record<string, string[]>
  >((activities, [stage, messages]) => {
    const displayStage = getDisplayStage(stage);

    activities[displayStage] = [...(activities[displayStage] ?? []), ...messages];

    return activities;
  }, {});
  const completedStageNames = new Set(
    (activeBidder?.completedStages ?? []).map(normalizeStageName)
  );
  const stageSummaries = Object.entries(activeBidder?.stageSummaries ?? {}).reduce<
    Record<string, string>
  >((summaries, [stage, activity]) => {
    summaries[getDisplayStage(stage)] = activity;

    return summaries;
  }, {});
  const stageElapsedByStage = Object.entries(
    activeBidder?.stageElapsedByStage ?? {}
  ).reduce<Record<string, string>>((elapsedByStage, [stage, elapsed]) => {
    elapsedByStage[getDisplayStage(stage)] = elapsed;
    return elapsedByStage;
  }, {});
  const totalElapsed = formatTotalElapsed(activeBidder?.totalElapsed);
  const visibleStageIndex = isStreamCompleted ? stages.length - 1 : activeStageIndex;
  const liveStageActivities = stageActivities[stages[visibleStageIndex]];
  const liveActivityCount = liveStageActivities?.length ?? 0;
  const latestLiveActivity = liveStageActivities?.at(-1);

  useLayoutEffect(() => {
    const list = liveActivityListRef.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  }, [activeBidder?.id, visibleStageIndex, liveActivityCount, latestLiveActivity]);

  useEffect(() => {
    const activeDocumentId = activeBidder?.vendorDocumentId;
    if (!activeDocumentId || vendorDocumentId) return;

    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      params.set("vendorDocumentId", activeDocumentId);
      return params;
    }, { replace: true });
  }, [activeBidder?.vendorDocumentId, setSearchParams, vendorDocumentId]);

  useEffect(() => {
    if (!usesServerProgress || !tenderDocumentId) return;

    const refresh = () => {
      const history = useBidderHistoryStore.getState();
      if (history.loading && history.lastFetchedTenderDocumentId === tenderDocumentId) return;
      void fetchBidderHistory(tenderDocumentId, accessToken, true);
    };
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [accessToken, fetchBidderHistory, tenderDocumentId, usesServerProgress]);

  useEffect(() => {
    if (!activeBidder && !vendorDocumentId) navigate(returnPath, { replace: true });
  }, [activeBidder, returnPath, navigate, vendorDocumentId]);

  useEffect(() => {
    const completedDocumentId = activeBidder?.completed
      ? activeBidder.vendorDocumentId
      : usesServerProgress && serverStatus === "COMPLETED" ? vendorDocumentId : null;
    if (!completedDocumentId) return;

    const fileName = activeBidder?.fileName ?? serverBidder?.fileName;
    const path = documentScrutinyPath(tenderDocumentId, completedDocumentId, typeof fileName === 'string' ? fileName : undefined, activeBidder?.totalElapsed);
    navigate(path, {
      replace: true,
    });
  }, [activeBidder, navigate, serverBidder, serverStatus, tenderDocumentId, usesServerProgress, vendorDocumentId]);

  return (
    <section className={styles.aiPage} aria-label="AI in action">
      <TenderTopInfo />

      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderCopy}>
          <h1>
            <i className="pi pi-sparkles" aria-hidden="true" />
            AI In Action
          </h1>
          <p role="status">{serverStatus === "FAILED"
            ? "Processing failed"
            : usesServerProgress && !hasLiveStream
              ? historyError ?? "Showing the latest available server progress."
              : "Please wait while AI extracts bid details and identifies the required bid documents."}</p>
        </div>
        {usesServerProgress && (
          <AppButton
            type="button"
            className={styles.backButton}
            label="Back to bid submissions"
            onClick={() => navigate(returnPath)}
          />
        )}
      </div>

      <div className={styles.bidderStrip}>
        <span className={styles.streamIcon}>
          <span className={styles.pdfIcon} aria-hidden="true">{fileName.toLowerCase().endsWith(".zip") ? "ZIP" : "PDF"}</span>
        </span>
        <span className={styles.bidderText}>
          <strong>{fileName}</strong>
        </span>
        {totalElapsed && (
          <div className={styles.totalTime} aria-label={`Total time ${totalElapsed}`}>
            <span className={styles.totalTimeLabel}>Total Time</span>
            <strong className={styles.timerValue}>
              <i className="pi pi-clock" aria-hidden="true" />
              {totalElapsed}
            </strong>
          </div>
        )}
      </div>

      <div className={styles.stageRow}>
        {stages.map((stage, index) => {
          const hasActivities = Boolean(stageActivities[stage]?.length);
          const isStageCompleted =
            isStreamCompleted ||
            completedStageNames.has(normalizeStageName(stage)) ||
            (hasActivities && index < visibleStageIndex);
          const isCompleted =
            hasActivities && isStageCompleted;
          const isLive =
            isStreamLive &&
            !isStageCompleted &&
            index === visibleStageIndex;
          const elapsed = formatElapsed(stageElapsedByStage[stage]);

          return (
            <div
              className={`${styles.stageCard} ${
                isCompleted ? styles.completedStage : ""
              } ${isLive ? styles.liveStage : ""}`}
              key={stage}
            >
              {isCompleted && (
                <img className={styles.stageImage} src={bidderStreamIcon} alt="" />
              )}
              {isLive && (
                <img className={styles.stageImage} src={liveAnimation} alt="" />
              )}
              <strong>{stage}</strong>
              {elapsed && (
                <span className={styles.stageMetrics}>
                  <i className="pi pi-clock" aria-hidden="true" />
                  <span className={styles.stageTime}>
                    <span className={styles.stageTimeLabel}>MM:SS</span>
                    <span>{elapsed}</span>
                  </span>
                </span>
              )}
              {index < stages.length - 1 && (
                <span className={styles.stageArrow}>
                  <i className="pi pi-arrow-right" aria-hidden="true" />
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className={styles.activityGrid}>
        {stages.map((stage, stageIndex) => {
          const activities = stageActivities[stage] ?? [];
          const isStageCompleted =
            isStreamCompleted ||
            completedStageNames.has(normalizeStageName(stage)) ||
            (activities.length > 0 && stageIndex < visibleStageIndex);
          const completedActivity = isStageCompleted ? stageSummaries[stage] : undefined;
          const visibleActivities = activities.filter(
            (activity) =>
              activity !== completedActivity && !isFinalStreamActivity(activity)
          );
          const isCompleted =
            activities.length > 0 && isStageCompleted;
          const isLive =
            isStreamLive &&
            !isStageCompleted &&
            stageIndex === visibleStageIndex;
          return (
            <div
              className={`${styles.activityPanel} ${
                isCompleted ? styles.completedPanel : ""
              } ${isLive ? styles.workingPanel : ""}`}
              key={stage}
            >
              <h2>
                {isLive && (
                  <img className={styles.liveIcon} src={liveAnimation} alt="" />
                )}
                {isLive ? "Live Activity" : stage}
              </h2>
              <div
                className={styles.activityList}
                ref={isLive ? liveActivityListRef : undefined}
              >
                {visibleActivities.map((activity, index) => {
                  const displayActivity = formatActivityText(activity);
                  const hasCheckProgress = /\(\d+\s*\/\s*\d+\s*checks?\)/i.test(
                    activity
                  );
                  const isCurrentLiveActivity =
                    isLive && index === visibleActivities.length - 1;

                  return (
                    <span
                      className={styles.activityItem}
                      key={`${stage}-${activity}-${index}`}
                    >
                      {isCurrentLiveActivity ? (
                        <span className={styles.spinnerIcon}>
                          <ClassicSizeSpinner color="success" />
                        </span>
                      ) : (
                        <span className={styles.completedTick}>
                          <i className="pi pi-check" aria-hidden="true" />
                        </span>
                      )}
                      <span
                        className={`${styles.activityText} ${
                          isCurrentLiveActivity ? styles.activeActivityText : ""
                        }`}
                        title={hasCheckProgress ? activity : undefined}
                        aria-label={displayActivity || activity}
                      >
                        {displayActivity}
                      </span>
                    </span>
                  );
                })}
                {!visibleActivities.length && (
                  <span className={styles.emptyStageText}>Yet To start</span>
                )}
              </div>
              {(isCompleted || isLive) && (
                <footer className={styles.panelStatus}>
                  <span
                    className={`${styles.statusPill} ${
                      isCompleted ? styles.completedPill : styles.inProgressPill
                    }`}
                  >
                    <span aria-hidden="true" />
                    {isCompleted ? "Completed" : "In Progress"}
                  </span>
                  {isCompleted && completedActivity && (
                    <span
                      className={styles.statusActivity}
                      title={formatActivityText(completedActivity)}
                    >
                      {formatActivityText(completedActivity)}
                    </span>
                  )}
                </footer>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default AiInAction;

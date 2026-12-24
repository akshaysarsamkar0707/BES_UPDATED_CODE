import { X } from "@/constants/Icons";
import styles from "./Dashboard.module.scss";
import { useAuthStore } from "@/store/authStore";
import { errorMessage } from "@/utils/errorParser";
import { Modal } from "@/components/common/modal/Modal";
import { Recent } from "../../components/recent/Recent";
import { scheduleRequest } from "@/utils/scheduleRequest";
import { Summary } from "../../components/summary/Summary";
import { useNavigate, useLocation } from "react-router-dom";
import { Workflow } from "../../components/workflow/Workflow";
import { Upcoming } from "../../components/upcoming/Upcoming";
import { useCallback, useEffect, useRef, useState } from "react";
import { dashboardService } from "../../services/dashboard.service";
import { Streaming } from "@/components/common/streaming/Streaming";
import { BidUpload } from "@/components/common/bid-upload/BidUpload";
import { initialState, loadSection, greeting, fileError, reviewPath, uploadedAnalysis } from "../../utils/dashboard.utils";
import type {LatestActivity,RecentBid,SectionState,Summary as SummaryData,UpcomingBid,UploadEvent,UploadResult,} from "../../types/dashboard.types";


export function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [files, setFiles] = useState<File[]>([]);
  const [complete, setComplete] = useState(false);
  const user = useAuthStore((state) => state.user);
  const [streaming, setStreaming] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [events, setEvents] = useState<UploadEvent[]>([]);
  const [timeGreeting, setTimeGreeting] = useState(greeting);
  const uploadController = useRef<AbortController | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [recent, setRecent] = useState<SectionState<RecentBid[]>>(initialState);
  const [summary, setSummary] =useState<SectionState<SummaryData>>(initialState);
  const [activity, setActivity] =useState<SectionState<LatestActivity>>(initialState);
  const [upcoming, setUpcoming] =useState<SectionState<UpcomingBid[]>>(initialState);
  const [open, setOpen] = useState(() => Boolean(location.state && typeof location.state === "object" && "openEvaluation" in location.state && location.state.openEvaluation === true));

  const loadDashboard = useCallback((signal: AbortSignal) => {
    scheduleRequest(signal, () => {
      void loadSection(dashboardService.summary(signal), setSummary, signal);
      void loadSection(dashboardService.activity(signal), setActivity, signal);
      void loadSection(dashboardService.upcoming(signal), setUpcoming, signal);
      void loadSection(dashboardService.recent(signal), setRecent, signal);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    const timer = window.setInterval(() => setTimeGreeting(greeting()), 60_000);
    return () => { controller.abort(); window.clearInterval(timer);};
  }, [loadDashboard]);

  useEffect(() => () => uploadController.current?.abort(), []);

  function openEvaluation() {
    if (!uploading) {
      setFiles([]);
      setUploadError("");
      setEvents([]);
      setResult(null);
      setComplete(false);
      setStreaming(false);
    } else setStreaming(true);
    setOpen(true);
  }

  function selectFiles(incoming: File[]) {
    const unique = new Map( [...files, ...incoming].map((file) => [ `${file.name}-${file.size}-${file.lastModified}`, file, ]),);
    const next = Array.from(unique.values());
    const error = fileError(next);
    if (error) {
      setUploadError(error);
      return;
    }
    setFiles(next);
    setUploadError("");
  }

  async function startAnalysis() {
    const error = fileError(files);
    if (error) {
      setUploadError(error);
      return;
    }
    if (uploading) return;
    const controller = new AbortController();
    uploadController.current = controller;
    setUploadError("");
    setEvents([]);
    setResult(null);
    setComplete(false);
    setUploading(true);
    setStreaming(true);
    try {
      const response = await dashboardService.upload(
        files,
        (event) => { setEvents((current) => current.some((item) => item.message === event.message) ? current.map((item) => item.message === event.message ? event : item,) : [...current, event],);},
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setResult(response);
        setComplete(true);
      }
    } catch (error) {
      if (!controller.signal.aborted) setUploadError(errorMessage(error));
    } finally {
      if (!controller.signal.aborted) setUploading(false);
      if (uploadController.current === controller)
        uploadController.current = null;
    }
  }

  function continueToReview() {
    setOpen(false);
    navigate(reviewPath(result), { state: { uploadedAnalysis: uploadedAnalysis(result) } });
  }

  return (
    <div className={styles["dashboard"]}>
      <header className={styles["dashboard__dashboard-header"]}>
        <div className={styles["dashboard__welcome-text"]}>
          <h1> {timeGreeting}, {user?.personName?.trim() || "User"}!</h1>
          <p> Monitor tender evaluations, review AI-generated document mappings, and compare bid submissions, all from one workspace.</p>
        </div>
        <button type="button" className={styles["dashboard__new-evaluation-button"]} onClick={openEvaluation}>
          <span aria-hidden="true">+</span> New Evaluation
        </button>
      </header>
      <Summary state={summary} />
      <div className={styles["dashboard__dashboard-grid"]}>
        <Workflow state={activity} />
        <Upcoming state={upcoming} />
      </div>
      <Recent state={recent} />
      <Modal
        isOpen={open}
        title={streaming ? "Tender analysis" : "New evaluation"}
        onClose={() => setOpen(false)}
        hideHeader
        className={`${styles["dashboard__upload-modal"]} ${streaming ? styles["dashboard__streaming-modal"] : ""}`}
        bodyClassName={styles["dashboard__upload-modal-body"]}
      >
        <button
          type="button"
          className={styles["dashboard__close-button"]}
          aria-label="Close new evaluation"
          onClick={() => setOpen(false)}
        >
          <X size={14} />
        </button>
        {streaming ? (
          <Streaming
            events={events}
            error={uploadError || null}
            isComplete={complete}
            onContinue={continueToReview}
          />
        ) : (
          <BidUpload
            isAnalyzing={uploading}
            selectedFiles={files}
            uploadError={uploadError || null}
            onFilesSelect={selectFiles}
            onRemoveFile={(index) => {
              setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index),);
              setUploadError("");
            }}
            onStartAnalysis={() => {
              void startAnalysis();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

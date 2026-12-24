import { ChevronRight } from "@/constants/Icons";
import { errorMessage } from "@/utils/errorParser";
import styles from "./DashboardHeader.module.scss";
import { http } from "@/services/api/http.service";
import { useLocation, useNavigate } from "react-router-dom";
import { Modal } from "@/components/common/modal/Modal";
import { scheduleRequest } from "@/utils/scheduleRequest";
import { Button } from "@/components/common/button/Button";
import { API_ENDPOINTS } from "@/services/api/apiEndpoints";
import { useEffect, useState, type FormEvent } from "react";
import feedbackIcon from "@/assets/images/svg/feedback-icon.svg";
import {getBreadcrumbItems,getBreadcrumbPath,} from "@/utils/breadcrumb.utils";
import type { FeedbackPagesResponse, FeedbackResponse,} from "@/types/Feedback.type";

export function DashboardHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    scheduleRequest(controller.signal, () => {fetchFeedbackPages(controller.signal); });
    return () => controller.abort();
  }, [open]);

  async function fetchFeedbackPages(signal: AbortSignal) {
    setLoadingPages(true);
    try {
      const response = await http.get<FeedbackPagesResponse>( API_ENDPOINTS.dashboard.feedbackPages, { signal, skipGlobalLoader: true,},);
      if (!response?.status) { throw new Error(response?.message || "Failed to fetch feedback pages.");}
      setPages(Array.isArray(response.data) ? response.data : []);
    } catch (caught: unknown) {
      if (!signal.aborted) { setError(errorMessage(caught)); }
    } finally {
      if (!signal.aborted) { setLoadingPages(false);}
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const body = new FormData();
    body.set("feedbackPageName", String(fields.get("feedbackPageName") ?? ""));
    body.set("feedbackComments", String(fields.get("feedbackComments") ?? ""));
    attachments.forEach((file) => body.append("screenshots", file));
    setSaving(true);
    setError("");
    try {
      const result = await http.post<FeedbackResponse | undefined>( API_ENDPOINTS.dashboard.saveFeedback, body, { skipGlobalLoader: true },);
      if (result?.status === false)
        throw new Error(result.message || "Failed to submit feedback.");
      setSuccess(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }
  function close() {
    setOpen(false);
    setError("");
    setSuccess(false);
    setAttachments([]);
    setPages([]);
  }
  
  const breadcrumbs = getBreadcrumbItems(location.pathname);
  return (
    <header className={styles["dashboard-header"]}>
      <nav  className={styles["dashboard-header__breadcrumb"]}  aria-label="Breadcrumb">
        {breadcrumbs.map((item, index) => (
          <span className={styles["dashboard-header__breadcrumb-item"]} key={`${item.label}-${index}`}>
            {index > 0 && (<ChevronRight className={styles["dashboard-header__breadcrumb-separator"]} size={12} aria-hidden="true"/> )}
            {index === breadcrumbs.length - 1 || !item.path ? (<span className={styles["dashboard-header__breadcrumb-current"]} aria-current="page">  {item.label} </span> ) 
            : (
              <button type="button" className={`${styles["dashboard-header__breadcrumb-button"]} ${styles["dashboard-header__breadcrumb-root"]}`} onClick={() => navigate(getBreadcrumbPath(item.path!, location.search))}>
                {item.label}
              </button>
            )}
          </span>
        ))}
      </nav>
      <button
        type="button"
        className={styles["dashboard-header__feedback-button"]}
        aria-label="Send feedback"
        onClick={() => setOpen(true)}
      >
        <img
          className={styles["dashboard-header__feedback-icon"]}
          src={feedbackIcon}
          alt=""
        />
      </button>
      <Modal isOpen={open} title="Feedback" onClose={close}>
        {success ? (
          <p role="status">Feedback submitted successfully.</p>
        ) : (
          <form
            className={styles["dashboard-header__feedback-form"]}
            onSubmit={submit}
          >
            <label htmlFor="feedback-page">Feedback type</label>
            <select
              id="feedback-page"
              name="feedbackPageName"
              required
              disabled={loadingPages || !pages.length}
              defaultValue=""
            >
              <option value="" disabled>
                {loadingPages ? "Loading pages..." : "Select a page"}
              </option>
              {pages.map((page) => (
                <option key={page} value={page}>
                  {page.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <label htmlFor="feedback-comments">Share your feedback</label>
            <textarea
              id="feedback-comments"
              name="feedbackComments"
              rows={5}
              required
            />
            <label htmlFor="feedback-files">Attach screenshots</label>
            <input
              id="feedback-files"
              type="file"
              accept="image/*"
              multiple
              onChange={(event) =>
                setAttachments(Array.from(event.currentTarget.files ?? []))
              }
            />
            {error && <p role="alert">{error}</p>}
            <Button
              type="submit"
              loading={saving}
              disabled={loadingPages || !pages.length}
            >
              Submit
            </Button>
          </form>
        )}
      </Modal>
    </header>
  );
}

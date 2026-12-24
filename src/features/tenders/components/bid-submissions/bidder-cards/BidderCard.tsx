import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import threeDotsIcon from "@/assets/images/svg/three-dots-icons.svg";
import styles from "./BidderCard.module.scss";

type BidderCardStatus = "extracting" | "ready";

export interface BidderCardStep {
  title: string;
  progress: string;
  progressLabel?: string;
  completed?: boolean;
  tone?: "success" | "warning";
}

interface BidderCardProps {
  bidderName: string;
  tenderNumber: string;
  status: BidderCardStatus;
  createdDate?: string;
  isRecent?: boolean;
  steps?: BidderCardStep[];
  estimatedTime?: string;
  currentStage?: string;
  currentActivity?: string;
  messages?: string[];
  isDeleting?: boolean;
  // The bid's scores, shown under its processing steps.
  scores?: ReactNode;
  onClick?: () => void;
  onReviewClick?: () => void;
  onDeleteClick?: () => void;
}

const defaultSteps: BidderCardStep[] = [
  {
    title: "AI Verification",
    progress: "30/40",
    progressLabel: "Documents Approved",
    completed: true,
    tone: "success",
  },
  {
    title: "PQ Scrutiny",
    progress: "0/0",
    progressLabel: "Yet To Start",
    completed: false,
    tone: "warning",
  },
  {
    title: "Criteria Mapping",
    progress: "0/0",
    progressLabel: "Yet To Start",
    completed: false,
    tone: "success",
  },
];

const parseDashboardDate = (dateValue: string) => {
  const [datePart, timePart = ""] = dateValue.split(" ");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour = 0, minute = 0, second = 0] = timePart.split(":").map(Number);

  if (!day || !month || !year) {
    const isoDate = new Date(dateValue);

    return Number.isNaN(isoDate.getTime()) ? null : isoDate;
  }

  return new Date(year, month - 1, day, hour, minute, second);
};

const formatActivityDate = (createdDate: string) => {
  const parsedDate = parseDashboardDate(createdDate);

  if (!parsedDate) {
    return createdDate;
  }

  const today = new Date();
  const isToday =
    parsedDate.getDate() === today.getDate() &&
    parsedDate.getMonth() === today.getMonth() &&
    parsedDate.getFullYear() === today.getFullYear();
  const timeText = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(parsedDate);

  if (isToday) {
    return `Today, ${timeText}`;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate) + `, ${timeText}`;
};

const BidderCard = ({
  bidderName,
  status,
  createdDate,
  isRecent = false,
  steps = defaultSteps,
  estimatedTime = "15 mins",
  currentStage = "AI Verification",
  currentActivity = "Starting bidder analysis",
  messages,
  isDeleting = false,
  scores,
  onClick,
  onReviewClick,
  onDeleteClick,
}: BidderCardProps) => {
  const isExtracting = status === "extracting";
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const stageMessages = messages?.length ? messages : [currentActivity];
  const handleCardClick = onClick ?? onReviewClick;
  const isCardClickable = Boolean(handleCardClick);
  const isMenuOpen = Boolean(menuPosition);
  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    Boolean(target.closest("button, a, input, select, textarea"));

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeMenu = () => setMenuPosition(null);
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) return;
      if (moreButtonRef.current?.contains(target)) return;
      if (moreMenuRef.current?.contains(target)) return;

      closeMenu();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("scroll", closeMenu, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
    };
  }, [isMenuOpen]);

  const handleMoreButtonClick = () => {
    if (isMenuOpen) {
      setMenuPosition(null);
      return;
    }

    const buttonRect = moreButtonRef.current?.getBoundingClientRect();
    if (!buttonRect) return;

    const menuWidth = 84;
    const menuHeight = 28;
    const top =
      buttonRect.bottom + menuHeight > window.innerHeight
        ? buttonRect.top - menuHeight
        : buttonRect.bottom + 4;
    const left = Math.min(
      window.innerWidth - menuWidth - 8,
      Math.max(8, buttonRect.right - menuWidth)
    );

    setMenuPosition({ left, top });
  };

  const handleDeleteMenuClick = () => {
    setMenuPosition(null);
    onDeleteClick?.();
  };

  const deleteActions = onDeleteClick ? (
    <div className={styles.footerActions}>
      <button
        ref={moreButtonRef}
        className={styles.moreButton}
        type="button"
        aria-label="More bidder actions"
        aria-expanded={isMenuOpen}
        aria-haspopup="menu"
        title="More bidder actions"
        disabled={isDeleting}
        onClick={(event) => {
          event.stopPropagation();
          handleMoreButtonClick();
        }}
      >
        {isDeleting ? (
          <i className="pi pi-spin pi-spinner" aria-hidden="true" />
        ) : (
          <img src={threeDotsIcon} alt="" aria-hidden="true" />
        )}
      </button>
      {!isDeleting && menuPosition && createPortal(
        <div
          ref={moreMenuRef}
          className={styles.moreMenu}
          role="menu"
          aria-label="Bidder actions"
          style={{
            left: menuPosition.left,
            top: menuPosition.top,
          }}
        >
          <button
            type="button"
            role="menuitem"
            className={styles.moreMenuItem}
            onClick={(event) => {
              event.stopPropagation();
              handleDeleteMenuClick();
            }}
          >
            Delete
          </button>
        </div>,
        document.body
      )}
    </div>
  ) : null;

  return (
    <article
      className={`${styles.bidderCard} ${isExtracting ? styles.extractingCard : ""} ${
        isCardClickable ? styles.clickableCard : ""
      }`}
      role={isCardClickable ? "button" : undefined}
      tabIndex={isCardClickable ? 0 : undefined}
      onClick={(event) => {
        if (isInteractiveTarget(event.target)) return;

        handleCardClick?.();
      }}
      onKeyDown={(event) => {
        if (!handleCardClick || isInteractiveTarget(event.target)) return;

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleCardClick();
        }
      }}
    >
      <header className={styles.cardHeader}>
        <div>
          <h3>{bidderName}</h3>
        </div>

        <div className={styles.headerActions}>
          {(isExtracting || isRecent) && (
            <span className={styles.statusBadge}>
              {isExtracting ? "Extracting" : "Recent"}
            </span>
          )}
        </div>
      </header>

      {isExtracting ? (
        <>
          <div className={styles.extractingBody}>
            <span className={styles.successIcon}>
              <i className="pi pi-check" aria-hidden="true" />
            </span>
            <div className={styles.scanText}>
              <strong>{currentStage}...</strong>
              <div className={styles.scanBlock}>
                {stageMessages.map((message) => (
                  <span key={message}>{message}</span>
                ))}
              </div>
            </div>
          </div>

          <footer className={styles.extractingFooter}>
            <span className={styles.spinner} aria-hidden="true" />
            <strong>Extracting bidder documents...</strong>
            <span className={styles.time}>Estimated Time - {estimatedTime}</span>
            {deleteActions}
          </footer>
        </>
      ) : (
        <>
          <div className={styles.steps}>
            {steps.map((step) => (
              <div className={styles.step} key={step.title}>
                <span
                  className={`${styles.stepIcon} ${
                    step.completed ? styles.stepDone : styles.stepPending
                  }`}
                >
                  <i className="pi pi-check" aria-hidden="true" />
                </span>
                <span className={styles.stepText}>
                  <strong>{step.title}</strong>
                  <span>
                    <b
                      className={
                        step.tone === "warning"
                          ? styles.progressWarning
                          : styles.progressSuccess
                      }
                    >
                      {step.progress}
                    </b>{" "}
                    {step.progressLabel}
                  </span>
                </span>
              </div>
            ))}
          </div>

          {scores && <div className={styles.scores}>{scores}</div>}

          <footer
            className={`${styles.cardFooter} ${
              onReviewClick ? styles.clickableFooter : ""
            }`}
            role={onReviewClick ? "button" : undefined}
            tabIndex={onReviewClick ? 0 : undefined}
            onClick={(event) => {
              event.stopPropagation();
              onReviewClick?.();
            }}
            onKeyDown={(event) => {
              if (!onReviewClick) return;

              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onReviewClick();
              }
            }}
          >
            <span className={styles.footerLabel}>Uploaded on</span>
            {createdDate && (
              <span className={styles.footerDate}>{formatActivityDate(createdDate)}</span>
            )}
            {deleteActions}
          </footer>
        </>
      )}
    </article>
  );
};

export default BidderCard;

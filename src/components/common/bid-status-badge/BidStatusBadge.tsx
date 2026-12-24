import type { BidStatusBadgeProps } from "@/types/BidStatusBadge.type";
import styles from "./BidStatusBadge.module.scss";
export function BidStatusBadge({ status, className = "",}: BidStatusBadgeProps) {
  return (
    <span className={`${styles["bid-status-badge"]} ${styles[`bid-status-badge--${status.toLowerCase()}`]} ${className}`}>
      {status}
    </span>
  );
}

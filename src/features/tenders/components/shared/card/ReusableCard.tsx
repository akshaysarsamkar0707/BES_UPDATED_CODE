import type { ReusableCardProps } from "@/features/tenders/types/ReusableCard.type";
import type { PropsWithChildren } from "react";
import styles from "./ReusableCard.module.scss";

const ReusableCard = ({
  title,
  children,
  className = "",
  role,
  tabIndex,
  ariaLabel,
  onClick,
  onKeyDown,
}: PropsWithChildren<ReusableCardProps>) => {
  return (
    <div
      className={`${styles.card} ${className}`}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {title && <h2>{title}</h2>}
      <div className="p-card-body"><div className="p-card-content">{children}</div></div>
    </div>
  );
};

export default ReusableCard;

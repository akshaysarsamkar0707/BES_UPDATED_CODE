import type { KeyboardEvent, MouseEvent } from "react";

export interface ReusableCardProps {
  title?: string;
  className?: string;
  role?: string;
  tabIndex?: number;
  ariaLabel?: string;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
}


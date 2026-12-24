import type { ReactNode, MouseEvent } from "react";

export interface AppButtonProps {
  label?: ReactNode;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  icon?: ReactNode;
  iconPos?: "top" | "bottom" | "left" | "right";
  ariaLabel?: string;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  title?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}


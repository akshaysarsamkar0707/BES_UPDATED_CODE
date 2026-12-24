import type { AppButtonProps } from "@/features/tenders/types/AppButton.type";

const AppButton = ({
  label,
  type = "button",
  disabled = false,
  loading = false,
  className,
  icon,
  iconPos = "right",
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  title,
  onClick,
}: AppButtonProps) => {
  return (
    <button
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      title={title}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={className}
      onClick={onClick}
    >
      {(iconPos === "left" || iconPos === "top") && icon}
      {label}
      {(iconPos === "right" || iconPos === "bottom") && icon}
    </button>
  );
};

export default AppButton;

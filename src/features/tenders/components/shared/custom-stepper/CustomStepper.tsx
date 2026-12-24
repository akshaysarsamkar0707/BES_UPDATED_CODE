import type { CustomStepperProps } from "@/features/tenders/types/CustomStepper.type";
import styles from "./CustomStepper.module.scss";

const CustomStepper = ({
  steps,
  activeStep = 0,
  completed = false,
  className = "",
  layout = "stacked",
}: CustomStepperProps) => {
  const safeActiveStep = Math.min(Math.max(activeStep, 0), steps.length - 1);
  const lastStepIndex = steps.length - 1;
  const isInline = layout === "inline";
  const wrapperClassName = [
    styles.stepperWrapper,
    isInline && styles.stepperInline,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={wrapperClassName}
      role="list"
      aria-label="Workflow progress"
    >
      <span className={styles.track} aria-hidden="true" />
      {steps.map((step, index) => {
        const isCompleted = completed || index < safeActiveStep;
        const isActive = !completed && index === safeActiveStep;
        const stepClassName = [
          styles.step,
          isInline && styles.stepInline,
          index === 0 && styles.stepStart,
          index === lastStepIndex && styles.stepEnd,
        ]
          .filter(Boolean)
          .join(" ");
        const markerClassName = [
          styles.marker,
          isCompleted && styles.markerCompleted,
          isActive && styles.markerActive,
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div
            className={stepClassName}
            role="listitem"
            key={step.code ?? step.id ?? step.label}
          >
            <span className={markerClassName} aria-hidden="true">
              {isCompleted && <i className="pi pi-check" />}
            </span>
            <span className={styles.label}>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
};

export default CustomStepper;

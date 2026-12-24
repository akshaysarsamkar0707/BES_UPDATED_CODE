import type { StepperProps } from '@/types/Stepper.type';
import styles from './Stepper.module.scss';
export function Stepper({ steps, activeStep = 0, completed = false, layout = 'stacked', className = '' }: StepperProps) {
  const safeStep = Math.min(Math.max(activeStep, 0), steps.length - 1);
  const inline = layout === 'inline';
  return <div className={`${styles["stepper"]} ${inline ? styles["stepper--stepper-inline"] : ''} ${className}`} role="list" aria-label="Workflow progress"><span className={styles["stepper__track"]} aria-hidden="true"/>{steps.map((step, index) => {
    const done = completed || index < safeStep;
    const active = !completed && index === safeStep;
    return <div className={`${styles["stepper__step"]} ${inline ? styles["stepper--step-inline"] : ''} ${index === 0 ? styles["stepper--step-start"] : ''} ${index === steps.length - 1 ? styles["stepper--step-end"] : ''}`} role="listitem" aria-current={active ? 'step' : undefined} key={step.code ?? step.id ?? step.label}><span className={`${styles["stepper__marker"]} ${done ? styles["stepper--marker-completed"] : ''} ${active ? styles["stepper--marker-active"] : ''}`} aria-hidden="true">{done ? '?' : ''}</span><span className={styles["stepper__label"]}>{step.label}</span></div>;
  })}</div>;
}
export type { Step } from '@/types/Stepper.type';

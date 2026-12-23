import type { StepperProps } from '@/types/Stepper.type';
import styles from './Stepper.module.scss';
export function Stepper({ steps, activeStep = 0, completed = false, layout = 'stacked', className = '' }: StepperProps) { return <ol className={`${styles["stepper"]} ${styles[`stepper--${layout}`]} ${className}`} aria-label="Workflow progress">{steps.map((step, index) => { const done = completed || index < activeStep; return <li key={step.code ?? step.id ?? index} aria-current={!completed && index === activeStep ? 'step' : undefined}><span className={`${styles["stepper__marker"]} ${done ? styles["stepper--done"] : ''} ${!completed && index === activeStep ? styles["stepper--active"] : ''}`} aria-hidden="true">{done ? '?' : index + 1}</span><span>{step.label}</span></li>; })}</ol>; }

export type { Step } from '@/types/Stepper.type';

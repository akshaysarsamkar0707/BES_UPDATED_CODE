export interface Step { id?: string | number; code?: string; label: string }
export interface StepperProps { steps: Step[]; activeStep?: number; completed?: boolean; layout?: 'stacked' | 'inline'; className?: string }

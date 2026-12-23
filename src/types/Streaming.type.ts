import type { Step } from './Stepper.type';
export interface StreamingEvent { status: string; progress: number; message: string }
export interface StreamingProps { title?: string; steps?: Step[]; activeStep?: number; completed?: boolean; heading?: string; description?: string; successTitle?: string; continueLabel?: string; status?: string; message?: string; events?: StreamingEvent[]; error?: string | null; isComplete?: boolean; continueLoading?: boolean; className?: string; onContinue?: () => void }

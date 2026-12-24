export interface StepItem {
  id?: number | string;
  code?: string;
  label: string;
}

export interface CustomStepperProps {
  steps: StepItem[];
  activeStep?: number;
  completed?: boolean;
  className?: string;
  layout?: "stacked" | "inline";
}


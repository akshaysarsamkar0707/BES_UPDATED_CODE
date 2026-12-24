export interface FinalBidderDecisionModalProps {
  isOpen: boolean;
  vendorDocumentId?: string | number | null;
  bidderName?: string;
  bidderSummary?: Record<string, unknown> | null;
  onClose: () => void;
  onSubmitted?: () => void;
}


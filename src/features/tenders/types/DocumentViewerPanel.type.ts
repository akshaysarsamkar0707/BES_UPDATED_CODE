export interface DocumentViewerPanelProps {
  documentUrl?: string;
  documentName?: string;
  contentType?: string;
  loading?: boolean;
  error?: string | null;
  showFitDocumentButton?: boolean;
  initialPage?: number;
  autoScrollOnLoad?: boolean;
  pageRanges?: Array<{ documentId: string; pages: number[] }>;
  detectedPageCount?: number;
  selectedDocumentId?: string | null;
  onPageRangeSelect?: (documentId: string) => void;
}


export type TenderAnalysisData = Record<string, unknown>;

export interface TenderHeader extends TenderAnalysisData {
  tenderDocumentId?: string | number | null;
  extractedDataId?: string | number | null;
  bidderProcessingStage?: number | null;
  biddeerProcessingStage?: number | null;
}

export interface TenderAnalysisResponse {
  status?: boolean;
  message?: string;
  data?: { extractedFile?: TenderAnalysisData | string | null } | null;
  result?: TenderAnalysisData | string | null;
}

export interface TenderUpdatePayload {
  extractedDataId: string | number;
  tendorDocumentId: string | number;
  extractedFile: TenderAnalysisData;
}

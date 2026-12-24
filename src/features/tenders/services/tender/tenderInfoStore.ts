import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { authenticatedGet } from '@/services/api/http.service';
export interface TenderHeader {
  tenderDocumentId?: string | number | null;
  extractedDataId?: string | number | null;
  buyerOrganisation?: string | number | null;
  bidNumber?: string | number | null;
  department?: string | number | null;
  bidOpeningDate?: string | number | null;
  bidClosingOnDate?: string | number | null;
  estimatedValue?: string | number | null;
  bidderCount?: string | number | null;
  bidderProcessingStage?: number | null;
  bidAnalysisStatus?: string | null;
  bidderAnalysisStatus?: string | null;
  pqScrutinyStatus?: string | null;
  closingStatus?: string | null;
  [key: string]: unknown;
}

interface TenderInfoState {
  tenderHeader: TenderHeader | null;
  loading: boolean;
  error: string | null;
  message: string | null;
  fetchTenderHeader: (
    tenderDocumentId: number | string,
    token?: string | null
  ) => Promise<void>;
}

const getTenderHeaderData = (result: unknown): TenderHeader | null => {
  if (!result || typeof result !== "object") return null;

  const resultRecord = result as Record<string, unknown>;
  const data = resultRecord.data ?? resultRecord.DATA;

  let headerData: TenderHeader | null = null;
  
  if (data && typeof data === "object" && !Array.isArray(data)) {
    headerData = data as TenderHeader;
  } else {
    headerData = resultRecord as TenderHeader;
  }

  // Handle API typo: map biddeerProcessingStage to bidderProcessingStage
  if (headerData && !headerData.bidderProcessingStage) {
    const dataRecord = headerData as Record<string, unknown>;
    if ('biddeerProcessingStage' in dataRecord) {
      headerData.bidderProcessingStage = dataRecord.biddeerProcessingStage as number | null;
    }
  }

  return headerData;
};

let latestHeaderRequest = 0;

export const useTenderInfoStore = create<TenderInfoState>((set) => ({
  tenderHeader: null,
  loading: false,
  error: null,
  message: null,

  fetchTenderHeader: async (tenderDocumentId) => {
    const requestId = ++latestHeaderRequest;
    set({ tenderHeader: null, loading: true, error: null, message: null });

    try {
      const response = await authenticatedGet(
        `${API_ENDPOINTS.tenders.header}/${encodeURIComponent(String(tenderDocumentId))}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch tender header");
      }

      const result = (await response.json()) as {
        data?: TenderHeader;
        DATA?: TenderHeader;
        message?: string;
        MESSAGE?: string;
      };

      if (requestId !== latestHeaderRequest) return;

      set({
        tenderHeader: getTenderHeaderData(result),
        message: result.message ?? result.MESSAGE ?? null,
      });
    } catch (error) {
      if (requestId !== latestHeaderRequest) return;
      set({
        tenderHeader: null,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch tender header",
        message: null,
      });
    } finally {
      if (requestId === latestHeaderRequest) set({ loading: false });
    }
  },
}));

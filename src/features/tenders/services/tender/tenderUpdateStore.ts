import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { http } from '@/services/api/http.service';
import type { BidExtractedInfo } from "./bidExtractedInfoStore";

export interface TenderUpdatePayload {
  extractedDataId: string | number;
  tendorDocumentId: string | number;
  extractedFile: BidExtractedInfo | Record<string, never>;
}

interface TenderUpdateResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: TenderUpdatePayload;
}

interface TenderUpdateState {
  data: TenderUpdateResponse | null;
  loading: boolean;
  error: string | null;
  message: string | null;
  updateExtractedData: (
    payload: TenderUpdatePayload,
    token?: string | null
  ) => Promise<TenderUpdateResponse>;
  resetTenderUpdate: () => void;
}

export const useTenderUpdateStore = create<TenderUpdateState>((set) => ({
  data: null,
  loading: false,
  error: null,
  message: null,

  updateExtractedData: async (payload) => {
    set({ loading: true, error: null, message: null });

    try {
      const result = await http.put<TenderUpdateResponse>(API_ENDPOINTS.tenders.updateExtractedData, payload);

      if (result.status === false) {
        throw new Error(result.message ?? "Failed to update tender data");
      }

      set({
        data: result,
        loading: false,
        error: null,
        message: result.message ?? "Tender data updated successfully",
      });

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to update tender data";

      set({
        data: null,
        loading: false,
        error: errorMessage,
        message: null,
      });

      throw error;
    }
  },

  resetTenderUpdate: () => {
    set({ data: null, loading: false, error: null, message: null });
  },
}));

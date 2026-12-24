import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

interface BidCloseResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface BidCloseState {
  loading: boolean;
  error: string | null;
  message: string | null;
  closeCompairBid: (
    tenderDocumentId: string | number,
    token?: string | null
  ) => Promise<BidCloseResponse>;
  resetBidClose: () => void;
}

export const useBidCloseStore = create<BidCloseState>((set) => ({
  loading: false,
  error: null,
  message: null,

  closeCompairBid: async (tenderDocumentId, token) => {
    void token;
    set({ loading: true, error: null, message: null });

    try {
      const result = await http.put<BidCloseResponse>(API_ENDPOINTS.bidders.getClosedBids, undefined, { query: { tenderDocumnetId: String(tenderDocumentId) }, skipGlobalLoader: true });

      if (result.status === false) {
        throw new Error(result.message ?? "Failed to close bid");
      }

      set({
        loading: false,
        error: null,
        message: result.message ?? "Bid closed successfully",
      });

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to close bid";

      set({ loading: false, error: errorMessage, message: null });
      throw new Error(errorMessage);
    }
  },

  resetBidClose: () => {
    set({ loading: false, error: null, message: null });
  },
}));

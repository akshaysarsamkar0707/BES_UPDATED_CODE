import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

interface BidderDeleteResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface BidderDeleteState {
  loading: boolean;
  error: string | null;
  message: string | null;
  deleteBidder: (
    vendorDocumentId: string | number,
    token?: string | null
  ) => Promise<BidderDeleteResponse>;
  resetBidderDelete: () => void;
}

const parseDeleteResponse = async (
  response: Response
): Promise<BidderDeleteResponse> => {
  const responseText = await response.text();

  if (!responseText) {
    return {};
  }

  try {
    return JSON.parse(responseText) as BidderDeleteResponse;
  } catch {
    return { message: responseText };
  }
};

export const useBidderDeleteStore = create<BidderDeleteState>((set) => ({
  loading: false,
  error: null,
  message: null,

  deleteBidder: async (vendorDocumentId, token) => {
    void token;
    set({ loading: true, error: null, message: null });

    try {
      const response = await http.delete<Response>(API_ENDPOINTS.bidders.deleteBidder, {
        query: { vendorDocumentId: String(vendorDocumentId) },
        skipGlobalLoader: true,
        responseHandler: async (result) => result,
      });
      const result = await parseDeleteResponse(response);

      if (!response.ok || result.status === false) {
        throw new Error(result.message ?? "Failed to delete bidder");
      }

      set({
        loading: false,
        error: null,
        message: result.message ?? "Bidder deleted successfully",
      });

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to delete bidder";

      set({ loading: false, error: errorMessage, message: null });
      throw new Error(errorMessage);
    }
  },

  resetBidderDelete: () => {
    set({ loading: false, error: null, message: null });
  },
}));

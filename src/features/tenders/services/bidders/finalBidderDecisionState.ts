import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

export type FinalBidderDecisionStatus = "QUALIFY" | "DISQUALIFY";

interface FinalBidderDecisionResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface FinalBidderDecisionState {
  loading: boolean;
  error: string | null;
  message: string | null;
  updateFinalBidderDecision: (
    vendorDocumentId: string | number,
    finalVendorQualifyingStatus: FinalBidderDecisionStatus,
    finalSelectionComment: string,
    token?: string | null
  ) => Promise<FinalBidderDecisionResponse>;
  resetFinalBidderDecision: () => void;
}

export const useFinalBidderDecisionStore = create<FinalBidderDecisionState>(
  (set) => ({
    loading: false,
    error: null,
    message: null,

    updateFinalBidderDecision: async (
      vendorDocumentId,
      finalVendorQualifyingStatus,
      finalSelectionComment,
      token
    ) => {
      set({ loading: true, error: null, message: null });

      try {
        const queryParams = new URLSearchParams({
          vendorDocumentId: String(vendorDocumentId),
          finalVendorQualifyingStatus,
          finalSelectionComment,
        });
        const response = await fetch(
          `${BASEURL}${API_ENDPOINTS.bidders.updateFinalBidderDecision}?${queryParams.toString()}`,
          {
            method: "PUT",
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          }
        );
        const result = (await response.json()) as FinalBidderDecisionResponse;

        if (!response.ok || result.status === false) {
          throw new Error(result.message ?? "Failed to update bidder decision");
        }

        set({
          loading: false,
          error: null,
          message: result.message ?? "Bidder decision updated successfully",
        });

        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to update bidder decision";

        set({ loading: false, error: errorMessage, message: null });
        throw error;
      }
    },

    resetFinalBidderDecision: () => {
      set({ loading: false, error: null, message: null });
    },
  })
);

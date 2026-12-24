import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import type { ScorecardBidder } from "../../components/scorecard/scoring";

interface BidderScorecardState {
  bidders: ScorecardBidder[];
  // Which tender "bidders" belongs to; empty until a load succeeds.
  tenderDocumentId: string;
  loading: boolean;
  error: string | null;
  fetchScorecard: (tenderDocumentId: string, token?: string | null) => Promise<void>;
}

let latestScorecardRequest = 0;

export const useBidderScorecardStore = create<BidderScorecardState>((set) => ({
  bidders: [],
  tenderDocumentId: "",
  loading: false,
  error: null,

  fetchScorecard: async (tenderDocumentId, token) => {
    const requestId = ++latestScorecardRequest;
    set((state) => ({
      loading: true,
      error: null,
      // Never show one tender's bidders under another.
      ...(state.tenderDocumentId === tenderDocumentId
        ? {}
        : { bidders: [], tenderDocumentId: "" }),
    }));

    try {
      const response = await fetch(
        `${BASEURL}${API_ENDPOINTS.bidders.getBidderScorecard}?tenderDocumentId=${encodeURIComponent(
          tenderDocumentId
        )}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : undefined }
      );
      const result = await response.json();
      if (requestId !== latestScorecardRequest) return;

      if (!response.ok || result?.status === false) {
        throw new Error(result?.message ?? "Failed to load the scorecard");
      }

      set({
        bidders: result?.data?.bidders ?? [],
        tenderDocumentId,
        loading: false,
      });
    } catch (error) {
      if (requestId !== latestScorecardRequest) return;
      // What is already on screen stays; the message says it may be out of date.
      set({
        loading: false,
        error:
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : "Can't reach the server",
      });
    }
  },
}));

import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { authenticatedGet, ServiceUnavailableError } from '@/services/api/http.service';

export interface UploadedBidderSummary {
  [key: string]: unknown;
  uploadProgress?: { stage: string; activity: string } | null;
}

export const getServerUploadProgress = (bidder: UploadedBidderSummary) => {
  const step = typeof bidder.currentStep === "string"
    ? bidder.currentStep.toLowerCase().replaceAll("_", " ")
    : "";
  return bidder.uploadProgress ?? {
    stage: step ? step[0].toUpperCase() + step.slice(1) : "Processing on server",
    activity: "Checking the current upload status…",
  };
};

type UploadedBiddersSummaryResponse = {
  data?: unknown;
  DATA?: unknown;
  result?: unknown;
  message?: string;
  MESSAGE?: string;
  status?: boolean;
  SUCCESS?: boolean;
};

interface BidderHistoryState {
  uploadedBiddersSummary: UploadedBidderSummary[];
  lastFetchedTenderDocumentId: string | null;
  loading: boolean;
  error: string | null;
  // True when the last reload could not reach the server at all.
  connectionLost: boolean;
  fetchUploadedBiddersSummary: (
    tenderDocumentId: string | number,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
}

const getSummaryList = (value: unknown): UploadedBidderSummary[] => {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is UploadedBidderSummary =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }

  if (!value || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  const listKeys = [
    "uploadedBiddersSummary",
    "uploadedBidders",
    "bidders",
    "vendors",
    "vendorSummary",
    "content",
    "list",
  ];

  for (const key of listKeys) {
    const list = getSummaryList(record[key]);

    if (list.length) return list;
  }

  return [];
};

let latestSummaryRequest = 0;

export const useBidderHistoryStore = create<BidderHistoryState>((set, get) => ({
  uploadedBiddersSummary: [],
  lastFetchedTenderDocumentId: null,
  loading: false,
  error: null,
  connectionLost: false,

  fetchUploadedBiddersSummary: async (tenderDocumentId, token, force = false) => {
    const normalizedTenderId = String(tenderDocumentId);

    if (!normalizedTenderId) return;

    const { lastFetchedTenderDocumentId, loading } = get();

    if (!force && lastFetchedTenderDocumentId === normalizedTenderId) {
      return;
    }

    if (!force && loading) {
      return;
    }

    const requestId = ++latestSummaryRequest;
    set({
      loading: true,
      error: null,
      lastFetchedTenderDocumentId: normalizedTenderId,
      // Never show one tender's bidders under another.
      ...(lastFetchedTenderDocumentId === normalizedTenderId
        ? {}
        : { uploadedBiddersSummary: [] }),
    });

    try {
      const response = await authenticatedGet(
        `${API_ENDPOINTS.bidders.getUploadedBiddersSummary}/${encodeURIComponent(
          normalizedTenderId
        )}`,
        token
      );

      const result = (await response.json()) as UploadedBiddersSummaryResponse;

      if (!response.ok || result.status === false || result.SUCCESS === false) {
        throw new Error(
          result.message ?? result.MESSAGE ?? "Failed to fetch uploaded bid"
        );
      }

      if (requestId !== latestSummaryRequest) return;

      set({
        uploadedBiddersSummary: getSummaryList(
          result.data ?? result.DATA ?? result.result ?? result
        ),
        loading: false,
        error: null,
        connectionLost: false,
      });
    } catch (error) {
      if (requestId !== latestSummaryRequest) return;

      // Keep what is already on screen: a failed reload does not mean the
      // bidders are gone, and emptying the list also stopped further checks.
      set({
        connectionLost: error instanceof ServiceUnavailableError,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch uploaded bidders",
      });
    }
  },
}));

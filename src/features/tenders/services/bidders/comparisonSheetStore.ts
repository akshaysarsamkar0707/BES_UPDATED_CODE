import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

export type ComparisonDecisionStatus = "QUALIFY" | "DISQUALIFY" | string;
export type ComparisonCriteriaStatus = "APPROVED" | "REJECTED" | "FLAG" | string;

export interface BidderComparisonCriteria {
  prequalificationCriteriaId?: number | string | null;
  technicalCriteriaId?: number | string | null;
  commercialCriteriaId?: number | string | null;
  clauseNo?: string | null;
  title?: string | null;
  aiResult?: string | null;
  maxMarks?: number | null;
  awardedMarks?: number | null;
  officerMarks?: number | null;
  officerMarksReason?: string | null;
  manuallyPqScrutinyStatus?: ComparisonCriteriaStatus | null;
  qualifiedBy?: string | null;
}

export interface BidderComparisonGroup {
  total?: number | null;
  approved?: number | null;
  rejected?: number | null;
  pending?: number | null;
  criteria?: BidderComparisonCriteria[] | null;
}

export interface BidderComparisonDocument {
  documentName?: string | null;
  aiResult?: string | null;
  manuallyPqScrutinyStatus?: ComparisonCriteriaStatus | null;
}

export interface BidderComparison {
  vendorDocumentId?: number | string | null;
  tenderDocumentId?: number | string | null;
  fileName?: string | null;
  vendorCompanyName?: string | null;
  finalQualifyingStatus?: ComparisonDecisionStatus | null;
  finalSelectionComment?: string | null;
  // Pass / fail clauses reviewed on the scrutiny screen.
  prequalification?: BidderComparisonGroup | null;
  technical?: BidderComparisonGroup | null;
  commercial?: BidderComparisonGroup | null;
  vendorPqDocumnetList?: (BidderComparisonDocument | string | null)[] | null;
  // Quoted price read from the financial bid; null when none was found.
  financialPrice?: number | string | null;
  financialCurrency?: string | null;
  // False when the amount in figures and the amount in words disagree.
  financialAmountsMatch?: boolean | null;
  financialExtractionStatus?: string | null;
}

export interface BidderComparisonSheet {
  tenderDocumentId?: number | string | null;
  totalBidders?: number | null;
  qualifiedBidders?: number | null;
  disqualifiedBidders?: number | null;
  bidders?: BidderComparison[] | null;
}

interface BidderComparisonSheetResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface CommpareSheetState {
  comparisonSheet: BidderComparisonSheet | null;
  tenderDocumentId: string | null;
  loading: boolean;
  error: string | null;
  message: string | null;
  getBidderComparisonSheet: (
    tenderDocumentId: string | number,
    token?: string | null
  ) => Promise<void>;
  resetBidderComparisonSheet: () => void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const getComparisonSheetData = (result: BidderComparisonSheetResponse) => {
  if (isRecord(result.data)) return result.data as BidderComparisonSheet;
  return null;
};

let latestComparisonRequest = 0;
let requestedTenderId: string | null = null;

export const useCommpareSheetStore = create<CommpareSheetState>((set) => ({
  comparisonSheet: null,
  tenderDocumentId: null,
  loading: false,
  error: null,
  message: null,

  getBidderComparisonSheet: async (tenderDocumentId, token) => {
    void token;
    const tenderId = String(tenderDocumentId);
    const requestId = ++latestComparisonRequest;
    const tenderChanged = requestedTenderId !== tenderId;
    requestedTenderId = tenderId;
    set({ loading: true, error: null, message: null, tenderDocumentId: tenderId, ...(tenderChanged ? { comparisonSheet: null } : {}) });

    try {
      const result = await http.get<BidderComparisonSheetResponse>(API_ENDPOINTS.bidders.getBidderComparisonSheet, { query: { tenderDocumentId: tenderId }, skipGlobalLoader: true });
      if (requestId !== latestComparisonRequest) return;

      if (result.status === false) {
        throw new Error(result.message ?? "Failed to fetch comparison sheet");
      }

      set({
        comparisonSheet: getComparisonSheetData(result),
        loading: false,
        error: null,
        message: result.message ?? null,
      });
    } catch (error) {
      if (requestId !== latestComparisonRequest) return;
      set({
        comparisonSheet: null,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch comparison sheet",
        message: null,
      });
    }
  },

  resetBidderComparisonSheet: () => {
    latestComparisonRequest += 1;
    requestedTenderId = null;
    set({
      comparisonSheet: null,
      tenderDocumentId: null,
      loading: false,
      error: null,
      message: null,
    });
  },
}));

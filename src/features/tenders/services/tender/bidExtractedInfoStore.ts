import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { http } from '@/services/api/http.service';

export interface BidCriteriaDocument {
  document_name?: string | null;
  alternate_documents?: string[] | null;
}

export interface BidCriteriaItem {
  clause_no?: string | number | null;
  title?: string | null;
  requirement?: string | null;
  Documents?: BidCriteriaDocument[] | null;
  page_no?: string | number | null;
  // Scored tenders (MPCB, Kumbh): the row's marks and its scoring-table category.
  section?: string | null;
  section_max_marks?: number | null;
  section_weightage?: number | null;
  max_marks?: number | null;
  marks_breakdown?: BidMarksBand[] | null;
}

export interface BidMarksBand {
  group?: string | null;
  condition?: string | null;
  marks?: number | null;
}

export interface BidCriteriaSection {
  section?: string | null;
  max_marks?: number | null;
  weightage?: number | null;
  criteria_marks?: number | null;
  clause_nos?: Array<string | number | null> | null;
}

export interface BidCriteriaSummary {
  criteria?: number | string | null;
  supported_document?: number | string | null;
  required_document?: number | string | null;
  optional_document?: number | string | null;
  total_marks?: number | null;
  sections?: BidCriteriaSection[] | null;
}

/** How bids are selected, as the tender states it (scored tenders). */
export interface BidEvaluationScheme {
  selection_method?: string | null;
  technical_weightage?: string | number | null;
  financial_weightage?: string | number | null;
  minimum_technical_score?: string | number | null;
  total_technical_marks?: number | null;
  final_score_formula?: string | null;
  tie_breaking_rule?: string | null;
  section_weightages?: Array<{ section?: string | null; weightage?: number | null }> | null;
}

export type TechnicalSpecificationValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | TechnicalSpecificationValue[]
  | Record<string, unknown>;

export type TechnicalSpecification = Record<string, TechnicalSpecificationValue>;

export interface BidExtractedInfo {
  bid_number?: string | null;
  work?: string | null;
  issue_date?: string | null;
  start_date?: string | null;
  bid_offer_validity_days?: string | number | null;
  bid_end_datetime?: string | null;
  bid_end_datetime_string?: string | null;
  bid_closing_datetime?: string | null;
  bid_opening_datetime?: string | null;
  bid_opening_datetime_string?: string | null;
  bid_type?: string | null;
  reverse_auction_enabled?: string | null;
  buyer_organisation?: string | null;
  buyer_office?: string | null;
  buyer_department?: string | null;
  item_category?: string[] | string | null;
  item_wise_quantity?: Record<string, string | number | null | undefined> | null;
  item_wise_value?: Record<string, string | number | null | undefined> | null;
  total_quantity?: string | number | null;
  estimated_cost?: string | number | null;
  inspection_required?: string | null;
  inspection_type?: string | null;
  emd_required?: string | null;
  emd_amount_inr?: string | number | null;
  epbg_percentage?: string | number | null;
  tech_spec?: string | null;
  product_count?: string | number | null;
  delivery_locations?: string | number | null;
  additional_specification_documents?: {
    count?: string | number | null;
    links?: Array<{ url: string; name: string }> | null;
  } | null;
  technical_specifications?:
    | Record<string, TechnicalSpecificationValue>
    | TechnicalSpecification[]
    | null;
  technical_catalogue?:
    | Record<string, TechnicalSpecificationValue>
    | TechnicalSpecification[]
    | null;
  // Pre-qualification (eligibility), technical (evaluation, with marks in
  // scored tenders), commercial and additional. Tenders extracted before
  // prequalification_criteria existed kept eligibility in technical_criteria.
  criteria?: {
    carry_over?: string[] | string | null;
    prequalification_summary?: BidCriteriaSummary | null;
    technical_summary?: BidCriteriaSummary | null;
    commercial_summary?: BidCriteriaSummary | null;
    additional_summary?: BidCriteriaSummary | null;
    prequalification_criteria?: BidCriteriaItem[] | null;
    technical_criteria?: BidCriteriaItem[] | null;
    commercial_criteria?: BidCriteriaItem[] | null;
    additional_criteria?: BidCriteriaItem[] | null;
  } | null;
  evaluation_scheme?: BidEvaluationScheme | null;
  prequalification_summary?: BidCriteriaSummary | null;
  technical_summary?: BidCriteriaSummary | null;
  commercial_summary?: BidCriteriaSummary | null;
  additional_summary?: BidCriteriaSummary | null;
}

type ApiResponse = {
  data?: {
    extractedFile?: BidExtractedInfo | string | null;
  } | null;
  result?: BidExtractedInfo | string | null;
};

const parseExtractedInfo = (value: BidExtractedInfo | string | null | undefined) => {
  if (!value) return null;

  if (typeof value === "string") {
    try {
      return JSON.parse(value) as BidExtractedInfo;
    } catch {
      return null;
    }
  }

  return value;
};

const getExtractedInfo = (result: ApiResponse) => {
  const payload = parseExtractedInfo(
    result?.data?.extractedFile ?? result?.result ?? null
  );

  if (!payload) return null;

  const apiPayload = payload as BidExtractedInfo & {
    Item_category?: BidExtractedInfo["item_category"];
  };

  return {
    ...payload,
    item_category: payload.item_category ?? apiPayload.Item_category ?? null,
    prequalification_summary:
      payload.prequalification_summary ??
      payload.criteria?.prequalification_summary ??
      null,
    technical_summary:
      payload.technical_summary ?? payload.criteria?.technical_summary ?? null,
    commercial_summary:
      payload.commercial_summary ?? payload.criteria?.commercial_summary ?? null,
    additional_summary:
      payload.additional_summary ?? payload.criteria?.additional_summary ?? null,
  };
};

interface BidExtractedInfoState {
  bidExtractedInfo: BidExtractedInfo | null;
  loading: boolean;
  error: string | null;
  setBidExtractedInfo: (data: BidExtractedInfo | null) => void;
  fetchBidExtractedInfo: (
    extractedDocumentId: number | string,
    token?: string | null
  ) => Promise<void>;
  resetBidExtractedInfo: () => void;
}

let latestAnalysisRequest = 0;

export const useBidExtractedInfoStore = create<BidExtractedInfoState>((set) => ({
  bidExtractedInfo: null,
  loading: false,
  error: null,

  setBidExtractedInfo: (data) => {
    set({ bidExtractedInfo: data, loading: false, error: null });
  },

  fetchBidExtractedInfo: async (extractedDocumentId) => {
    const requestId = ++latestAnalysisRequest;
    set({ bidExtractedInfo: null, loading: true, error: null });

    try {
      const result = await http.get<ApiResponse>(API_ENDPOINTS.tenders.extractedDetails, {
        query: { extractedDocumentId },
        skipGlobalLoader: true,
      });
      const payload = getExtractedInfo(result);

      if (requestId !== latestAnalysisRequest) return;

      set({ bidExtractedInfo: payload, loading: false, error: null });
    } catch (error) {
      if (requestId !== latestAnalysisRequest) return;
      set({
        bidExtractedInfo: null,
        loading: false,
        error: error instanceof Error ? error.message : "Failed to fetch extracted tender details",
      });
    }
  },

  resetBidExtractedInfo: () => {
    latestAnalysisRequest += 1;
    set({ bidExtractedInfo: null, loading: false, error: null });
  },
}));

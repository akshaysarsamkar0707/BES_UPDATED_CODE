import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { BASEURL } from '@/config/environment';
import { http } from '@/services/api/http.service';
import type { PriceReading, Scoring } from "../../components/scorecard/scoringTypes";

export interface FinancialExtraction {
  evaluationType: string | null;
  status: string | null;
  financialPrice: number | null;
  amountsMatch: boolean | null;
  currency: string | null;
  quote: string | null;
  page: number | null;
  extractedDocumentPath: string | null;
  note: string | null;
}

export type ScoringAction =
  | "/scheme/read"
  | "/scheme"
  | "/lock"
  | "/unlock"
  | "/evaluate"
  | "/mark"
  | "/technical/close"
  | "/technical/reopen"
  | "/price"
  | "/summary"
  | "/committee"
  | "/heads"
  | "/decision"
  | "/finalise";

interface BidScoringState {
  financialExtraction: (tenderDocumentId: string, vendorDocumentId: number, token?: string | null) => Promise<FinancialExtraction | null>;
  data: Scoring | null;
  busy: boolean;
  error: string | null;
  fetchScoring: (tenderDocumentId: string, token?: string | null) => Promise<void>;
  // Every change answers with the whole state. Resolves false if refused.
  change: (
    action: ScoringAction,
    method: "POST" | "PUT",
    tenderDocumentId: string,
    token?: string | null,
    body?: unknown
  ) => Promise<boolean>;
  // Reads a financial bid for the officer to confirm. Null if it could not be read.
  readPrice: (
    tenderDocumentId: string,
    vendorDocumentId: number,
    file: File,
    token?: string | null
  ) => Promise<PriceReading | null>;
}

const request = async <T = Scoring>(url: string, token?: string | null, init?: RequestInit) => {
  void token;
  const path = url.startsWith(BASEURL) ? url.slice(BASEURL.length) : url;
  const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
  const options = { skipGlobalLoader: true };
  const result = init?.method === 'POST'
    ? await http.post<{ status?: boolean; message?: string; data: T }>(path, body, options)
    : init?.method === 'PUT'
      ? await http.put<{ status?: boolean; message?: string; data: T }>(path, body, options)
      : await http.get<{ status?: boolean; message?: string; data: T }>(path, options);

  if (result?.status === false) {
    throw new Error(result?.message ?? "The request failed");
  }

  return result.data;
};

// A dropped network or an HTML error page is not worth showing word for word.
const message = (error: unknown) =>
  error instanceof Error && !(error instanceof TypeError) && !(error instanceof SyntaxError)
    ? error.message
    : "Can't reach the server";

const url = (path: string, tenderDocumentId: string) =>
  `${API_ENDPOINTS.bidders.bidScoring}${path}?tenderDocumentId=${encodeURIComponent(tenderDocumentId)}`;

let latestScoringRequest = 0;
let activeScoringTenderId = '';

export const useBidScoringStore = create<BidScoringState>((set, get) => ({
  financialExtraction: async (tenderDocumentId, vendorDocumentId, token) => {
    set({ busy: true, error: null });
    try {
      const data = await request<FinancialExtraction | null>(`${url("/financial-extraction", tenderDocumentId)}&vendorDocumentId=${vendorDocumentId}`, token);
      set({ busy: false });
      return data;
    } catch (error) {
      set({ busy: false, error: message(error) });
      throw error;
    }
  },
  data: null,
  busy: false,
  error: null,

  fetchScoring: async (tenderDocumentId, token) => {
    const requestId = ++latestScoringRequest;
    activeScoringTenderId = tenderDocumentId;
    // Never show one tender's evaluation under another.
    if (get().data && String(get().data?.tenderDocumentId) !== tenderDocumentId) {
      set({ data: null, error: null });
    }

    try {
      const data = await request(url("", tenderDocumentId), token);
      if (requestId !== latestScoringRequest) return;
      set({ data, error: null });
    } catch (error) {
      if (requestId !== latestScoringRequest) return;
      set({ error: message(error) });
    }
  },

  change: async (action, method, tenderDocumentId, token, body) => {
    latestScoringRequest += 1;
    activeScoringTenderId = tenderDocumentId;
    set({ busy: true, error: null });

    try {
      const data = await request(url(action, tenderDocumentId), token, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (activeScoringTenderId === tenderDocumentId) {
        latestScoringRequest += 1;
        set({ data, busy: false });
      } else set({ busy: false });
      return true;
    } catch (error) {
      set({ busy: false, error: message(error) });
      return false;
    }
  },

  readPrice: async (tenderDocumentId, vendorDocumentId, file, token) => {
    set({ busy: true, error: null });

    const form = new FormData();
    form.append("file", file);

    try {
      const reading = await request<PriceReading>(
        `${url("/price/read", tenderDocumentId)}&vendorDocumentId=${vendorDocumentId}`,
        token,
        { method: "POST", body: form }
      );
      set({ busy: false });
      return reading;
    } catch (error) {
      set({ busy: false, error: message(error) });
      return null;
    }
  },
}));

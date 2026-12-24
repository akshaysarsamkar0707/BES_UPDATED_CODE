import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import type { TechnicalCriteriaDocument } from "../criteria/technicalCriteria";

type ManualCommercialCriteriaStatus = "APPROVED" | "REJECTED";

export interface CommercialCriteriaItem {
  commercialCriteriaId?: number;
  vendorDocumentId?: number;
  clauseNo?: string | null;
  title?: string | null;
  requirement?: string | null;
  aiResult?: string | null;
  manuallyPqScrutinyStatus?: string | null;
  reason?: string | null;
  documents?: TechnicalCriteriaDocument[];
}

interface CommercialCriteriaResponse {
  data?: unknown;
  DATA?: unknown;
  result?: unknown;
  message?: string;
  MESSAGE?: string;
  status?: boolean;
  SUCCESS?: boolean;
}

interface CommercialCriteriaState {
  commercialCriteria: CommercialCriteriaItem[];
  selectedCommercialCriteriaId: string | null;
  lastFetchedVendorDocumentId: string | null;
  loading: boolean;
  error: string | null;
  pendingStatusByCommercialCriteriaId: ReadonlyMap<string, ManualCommercialCriteriaStatus>;
  setSelectedCommercialCriteriaId: (
    commercialCriteriaId: string | number
  ) => void;
  updateManualCommercialCriteriaScrutiny: (
    commercialCriteriaId: string | number,
    manuallyPqScrutinyStatus: ManualCommercialCriteriaStatus,
    token?: string | null
  ) => Promise<string | undefined>;
  fetchCommercialCriteria: (
    vendorDocumentId: string | number,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
  resetCommercialCriteria: () => void;
}

const getCommercialCriteriaList = (value: unknown): CommercialCriteriaItem[] => {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is CommercialCriteriaItem =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }

  if (!value || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  const listKeys = [
    "commercialCriteria",
    "commercialCriteriaList",
    "criteria",
    "content",
    "list",
  ];

  for (const key of listKeys) {
    const list = getCommercialCriteriaList(record[key]);

    if (list.length) return list;
  }

  return [];
};

let latestCriteriaRequest = 0;

export const useCommercialCriteriaStore = create<CommercialCriteriaState>(
  (set, get) => ({
    commercialCriteria: [],
    selectedCommercialCriteriaId: null,
    lastFetchedVendorDocumentId: null,
    loading: false,
    error: null,
    pendingStatusByCommercialCriteriaId: new Map(),

    setSelectedCommercialCriteriaId: (commercialCriteriaId) => {
      set({ selectedCommercialCriteriaId: String(commercialCriteriaId) });
    },

    updateManualCommercialCriteriaScrutiny: async (
      commercialCriteriaId,
      manuallyPqScrutinyStatus,
      token
    ) => {
      const normalizedId = String(commercialCriteriaId);
      const { pendingStatusByCommercialCriteriaId } = get();

      if (pendingStatusByCommercialCriteriaId.has(normalizedId)) return;

      set({
        pendingStatusByCommercialCriteriaId: new Map(pendingStatusByCommercialCriteriaId)
          .set(normalizedId, manuallyPqScrutinyStatus),
      });

      try {
        const endpoint = `${BASEURL}${API_ENDPOINTS.technicalCriteria.updateManualCommercialCriteriaScrutiny}`;
        const queryParams = new URLSearchParams({
          commercialCriteriaId: normalizedId,
          manuallyPqScrutinyStatus,
        });
        const response = await fetch(`${endpoint}?${queryParams}`, {
          method: "PUT",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const result = (await response.json().catch(() => null)) as
          | CommercialCriteriaResponse
          | null;

        if (!response.ok || !result || result.status === false || result.SUCCESS === false) {
          throw new Error(
            result?.message ??
              result?.MESSAGE ??
              "Failed to update commercial criteria status"
          );
        }

        set((state) => ({
          commercialCriteria: state.commercialCriteria.map((criteria) =>
            String(criteria.commercialCriteriaId) === normalizedId
              ? { ...criteria, manuallyPqScrutinyStatus }
              : criteria
          ),
        }));

        return (
          result.message ?? result.MESSAGE ?? "Commercial criteria status updated successfully"
        );
      } finally {
        const pendingStatuses = new Map(get().pendingStatusByCommercialCriteriaId);
        pendingStatuses.delete(normalizedId);
        set({ pendingStatusByCommercialCriteriaId: pendingStatuses });
      }
    },

    fetchCommercialCriteria: async (vendorDocumentId, token, force = false) => {
      const normalizedVendorDocumentId = String(vendorDocumentId);

      if (!normalizedVendorDocumentId) return;

      const { lastFetchedVendorDocumentId, loading } = get();

      if (!force && lastFetchedVendorDocumentId === normalizedVendorDocumentId) {
        return;
      }

      if (!force && loading) {
        return;
      }

      const requestId = ++latestCriteriaRequest;
      set({
        loading: true,
        error: null,
        lastFetchedVendorDocumentId: normalizedVendorDocumentId,
        ...(lastFetchedVendorDocumentId !== normalizedVendorDocumentId ? { commercialCriteria: [], selectedCommercialCriteriaId: null } : {}),
      });

      try {
        const response = await fetch(
          `${BASEURL}${API_ENDPOINTS.technicalCriteria.getCommercialCriteriaData}/${encodeURIComponent(
            normalizedVendorDocumentId
          )}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          }
        );
        const result = (await response.json()) as CommercialCriteriaResponse;
        if (requestId !== latestCriteriaRequest) return;

        if (!response.ok || result.status === false || result.SUCCESS === false) {
          throw new Error(
            result.message ?? result.MESSAGE ?? "Failed to fetch commercial criteria"
          );
        }

        const commercialCriteria = getCommercialCriteriaList(
          result.data ?? result.DATA ?? result.result ?? result
        );
        const firstCriteriaId = commercialCriteria[0]?.commercialCriteriaId;

        set({
          commercialCriteria,
          selectedCommercialCriteriaId:
            firstCriteriaId === undefined ? null : String(firstCriteriaId),
          loading: false,
          error: null,
        });
      } catch (error) {
        if (requestId !== latestCriteriaRequest) return;
        set({
          commercialCriteria: [],
          selectedCommercialCriteriaId: null,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to fetch commercial criteria",
        });
      }
    },

    resetCommercialCriteria: () => {
      latestCriteriaRequest += 1;
      set({
        commercialCriteria: [],
        selectedCommercialCriteriaId: null,
        lastFetchedVendorDocumentId: null,
        loading: false,
        error: null,
      });
    },
  })
);

import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

export type ManualPqScrutinyStatus = "APPROVED" | "REJECTED";

interface ManualPqStatusResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface PqStatusState {
  statusesByCriteriaId: Record<string, ManualPqScrutinyStatus>;
  loadingByCriteriaId: Record<string, boolean>;
  error: string | null;
  message: string | null;
  updateManualPqScrutinyDocumentCriteria: (
    vendorDocumentWiseCriteriaId: string | number,
    manuallyPqScrutinyStatus: ManualPqScrutinyStatus,
    token?: string | null
  ) => Promise<ManualPqStatusResponse>;
  resetPqStatus: () => void;
}

export const usePqStatusStore = create<PqStatusState>((set) => ({
  statusesByCriteriaId: {},
  loadingByCriteriaId: {},
  error: null,
  message: null,

  updateManualPqScrutinyDocumentCriteria: async (
    vendorDocumentWiseCriteriaId,
    manuallyPqScrutinyStatus,
    token
  ) => {
    void token;
    const normalizedId = String(vendorDocumentWiseCriteriaId);

    set((state) => ({
      loadingByCriteriaId: {
        ...state.loadingByCriteriaId,
        [normalizedId]: true,
      },
      error: null,
      message: null,
    }));

    try {
      const result = await http.put<ManualPqStatusResponse>(API_ENDPOINTS.bidderDocumentScrutiny.updateManualPqScrutinyDocumentCriteria, undefined, {
        query: { vendorDocumentWiseCriteriaId: normalizedId, manuallyPqScrutinyStatus },
        skipGlobalLoader: true,
      });

      if (result.status === false) {
        throw new Error(result.message ?? "Failed to update PQ scrutiny status");
      }

      set((state) => ({
        statusesByCriteriaId: {
          ...state.statusesByCriteriaId,
          [normalizedId]: manuallyPqScrutinyStatus,
        },
        loadingByCriteriaId: {
          ...state.loadingByCriteriaId,
          [normalizedId]: false,
        },
        error: null,
        message: result.message ?? "PQ scrutiny status updated successfully",
      }));

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to update PQ scrutiny status";

      set((state) => ({
        loadingByCriteriaId: {
          ...state.loadingByCriteriaId,
          [normalizedId]: false,
        },
        error: errorMessage,
        message: null,
      }));

      throw error;
    }
  },

  resetPqStatus: () => {
    set({
      statusesByCriteriaId: {},
      loadingByCriteriaId: {},
      error: null,
      message: null,
    });
  },
}));

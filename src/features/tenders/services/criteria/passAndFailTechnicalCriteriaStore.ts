import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

// The officer's pass / fail decision on a clause. One store per source:
//   usePassAndFailPrequalificationCriteriaStore -> prequalification_criteria
//   usePassAndFailTechnicalCriteriaStore        -> technical_criteria

export type ManualTechnicalCriteriaStatus = "APPROVED" | "REJECTED";

interface ManualTechnicalCriteriaResponse {
  status?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
}

interface PassAndFailTechnicalCriteriaState {
  statusesByTechnicalCriteriaId: Record<string, ManualTechnicalCriteriaStatus>;
  pendingStatusByTechnicalCriteriaId: Partial<Record<string, ManualTechnicalCriteriaStatus>>;
  error: string | null;
  message: string | null;
  updateManualTechnicalCriteriaScrutiny: (
    technicalCriteriaId: string | number,
    manuallyPqScrutinyStatus: ManualTechnicalCriteriaStatus,
    token?: string | null
  ) => Promise<ManualTechnicalCriteriaResponse>;
  setManualTechnicalCriteriaScrutinyStatus: (
    technicalCriteriaId: string | number,
    manuallyPqScrutinyStatus: ManualTechnicalCriteriaStatus
  ) => void;
  clearManualTechnicalCriteriaScrutinyStatus: (
    technicalCriteriaId: string | number
  ) => void;
  resetManualTechnicalCriteriaScrutiny: () => void;
}

const createPassAndFailStore = (endpoint: string, idParam: string, label: string) =>
  create<PassAndFailTechnicalCriteriaState>((set) => ({
    statusesByTechnicalCriteriaId: {},
    pendingStatusByTechnicalCriteriaId: {},
    error: null,
    message: null,

    updateManualTechnicalCriteriaScrutiny: async (
      technicalCriteriaId,
      manuallyPqScrutinyStatus,
      token
    ) => {
      const normalizedId = String(technicalCriteriaId);

      set((state) => ({
        pendingStatusByTechnicalCriteriaId: {
          ...state.pendingStatusByTechnicalCriteriaId,
          [normalizedId]: manuallyPqScrutinyStatus,
        },
        error: null,
        message: null,
      }));

      try {
        const queryParams = new URLSearchParams({
          [idParam]: normalizedId,
          manuallyPqScrutinyStatus,
        });
        const response = await fetch(
          `${endpoint}?${queryParams.toString()}`,
          {
            method: "PUT",
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          }
        );
        const result = (await response.json()) as ManualTechnicalCriteriaResponse;

        if (!response.ok || result.status === false) {
          throw new Error(
            result.message ?? `Failed to update ${label} status`
          );
        }

        set((state) => ({
          statusesByTechnicalCriteriaId: {
            ...state.statusesByTechnicalCriteriaId,
            [normalizedId]: manuallyPqScrutinyStatus,
          },
          pendingStatusByTechnicalCriteriaId: {
            ...state.pendingStatusByTechnicalCriteriaId,
            [normalizedId]: undefined,
          },
          error: null,
          message:
            result.message ?? `Status of the ${label} updated successfully`,
        }));

        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : `Failed to update ${label} status`;

        set((state) => ({
          pendingStatusByTechnicalCriteriaId: {
            ...state.pendingStatusByTechnicalCriteriaId,
            [normalizedId]: undefined,
          },
          error: errorMessage,
          message: null,
        }));

        throw error;
      }
    },

    setManualTechnicalCriteriaScrutinyStatus: (
      technicalCriteriaId,
      manuallyPqScrutinyStatus
    ) => {
      const normalizedId = String(technicalCriteriaId);

      set((state) => ({
        statusesByTechnicalCriteriaId: {
          ...state.statusesByTechnicalCriteriaId,
          [normalizedId]: manuallyPqScrutinyStatus,
        },
      }));
    },

    clearManualTechnicalCriteriaScrutinyStatus: (technicalCriteriaId) => {
      const normalizedId = String(technicalCriteriaId);

      set((state) => {
        const statusesByTechnicalCriteriaId = { ...state.statusesByTechnicalCriteriaId };
        delete statusesByTechnicalCriteriaId[normalizedId];

        return { statusesByTechnicalCriteriaId };
      });
    },

    resetManualTechnicalCriteriaScrutiny: () => {
      set({
        statusesByTechnicalCriteriaId: {},
        pendingStatusByTechnicalCriteriaId: {},
        error: null,
        message: null,
      });
    },
  }));

export const usePassAndFailTechnicalCriteriaStore = createPassAndFailStore(
  `${BASEURL}${API_ENDPOINTS.technicalCriteria.updateManualTechnicalCriteriaScrutiny}`,
  "technicalCriteriaId",
  "technical criteria"
);

export const usePassAndFailPrequalificationCriteriaStore = createPassAndFailStore(
  `${BASEURL}${API_ENDPOINTS.prequalificationCriteria.updateManualPrequalificationCriteriaScrutiny}`,
  "prequalificationCriteriaId",
  "pre-qualification criteria"
);

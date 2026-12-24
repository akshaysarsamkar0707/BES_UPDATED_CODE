import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

interface ViewDocumentState {
  documentUrl: string | null;
  contentType: string;
  selectedVendorDocumentWiseCriteriaId: string | null;
  loading: boolean;
  error: string | null;
  fetchViewDocumentByVendorDocumentWiseCriteriaId: (
    vendorDocumentWiseCriteriaId: string | number,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
  clearViewDocument: () => void;
}

const revokeDocumentUrl = (documentUrl: string | null) => {
  if (documentUrl) {
    URL.revokeObjectURL(documentUrl);
  }
};

const detectContentType = (
  arrayBuffer: ArrayBuffer,
  responseContentType: string | null
) => {
  const bytes = new Uint8Array(arrayBuffer.slice(0, 12));
  const headerText = new TextDecoder().decode(bytes);
  const normalizedContentType = responseContentType?.split(";")[0].trim() ?? "";

  if (headerText.startsWith("%PDF")) return "application/pdf";

  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (headerText.startsWith("GIF")) return "image/gif";
  if (headerText.startsWith("RIFF") && bytes[8] === 0x57 && bytes[9] === 0x45) {
    return "image/webp";
  }

  return normalizedContentType;
};

export const useViewDocumentStore = create<ViewDocumentState>((set, get) => ({
  documentUrl: null,
  contentType: "",
  selectedVendorDocumentWiseCriteriaId: null,
  loading: false,
  error: null,

  fetchViewDocumentByVendorDocumentWiseCriteriaId: async (
    vendorDocumentWiseCriteriaId,
    token,
    force = false
  ) => {
    void token;
    const normalizedId = String(vendorDocumentWiseCriteriaId);

    if (!normalizedId) return;

    const { documentUrl, loading, selectedVendorDocumentWiseCriteriaId } = get();

    if (!force && documentUrl && selectedVendorDocumentWiseCriteriaId === normalizedId) {
      return;
    }

    if (!force && loading && selectedVendorDocumentWiseCriteriaId === normalizedId) {
      return;
    }

    set({
      loading: true,
      error: null,
      selectedVendorDocumentWiseCriteriaId: normalizedId,
    });

    try {
      const response = await http.get<Response>(API_ENDPOINTS.bidderDocumentScrutiny.viewDocumentByVendorDocumentWiseCriteriaId, {
        query: { vendorDocumentWiseCriteriaId: normalizedId },
        skipGlobalLoader: true,
        responseHandler: async (result) => result,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch document");
      }

      const arrayBuffer = await response.arrayBuffer();
      const detectedContentType = detectContentType(
        arrayBuffer,
        response.headers.get("Content-Type")
      );
      const blob = new Blob([arrayBuffer], {
        type: detectedContentType || "application/octet-stream",
      });
      const nextDocumentUrl = URL.createObjectURL(blob);

      if (get().selectedVendorDocumentWiseCriteriaId !== normalizedId) {
        revokeDocumentUrl(nextDocumentUrl);
        return;
      }

      const previousDocumentUrl = get().documentUrl;

      set({
        documentUrl: nextDocumentUrl,
        contentType: detectedContentType,
        loading: false,
        error: null,
      });

      revokeDocumentUrl(previousDocumentUrl);
    } catch (error) {
      if (get().selectedVendorDocumentWiseCriteriaId !== normalizedId) {
        return;
      }

      revokeDocumentUrl(get().documentUrl);

      set({
        documentUrl: null,
        contentType: "",
        loading: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch document",
      });
    }
  },

  clearViewDocument: () => {
    revokeDocumentUrl(get().documentUrl);

    set({
      documentUrl: null,
      contentType: "",
      selectedVendorDocumentWiseCriteriaId: null,
      loading: false,
      error: null,
    });
  },
}));

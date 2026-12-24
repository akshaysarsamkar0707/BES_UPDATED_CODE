import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

import { http } from '@/services/api/http.service';

interface HighLightPdfState {
  documentUrl: string | null;
  contentType: string;
  selectedTenderId: string | null;
  loading: boolean;
  error: string | null;
  fetchHighLightPdf: (
    tenderId: string | number,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
  clearHighLightPdf: () => void;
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

export const useHighLightPdfStore = create<HighLightPdfState>((set, get) => ({
  documentUrl: null,
  contentType: "",
  selectedTenderId: null,
  loading: false,
  error: null,

  fetchHighLightPdf: async (tenderId, _token, force = false) => {
    void _token;
    const normalizedTenderId = String(tenderId);

    if (!normalizedTenderId) {
      get().clearHighLightPdf();
      return;
    }

    const { documentUrl, loading, selectedTenderId } = get();

    if (!force && documentUrl && selectedTenderId === normalizedTenderId) {
      return;
    }

    if (!force && loading && selectedTenderId === normalizedTenderId) {
      return;
    }

    set({
      loading: true,
      error: null,
      selectedTenderId: normalizedTenderId,
    });

    try {
      const response = await http.get<Response>(API_ENDPOINTS.tenders.viewUploadedTender, {
        query: { tenderId: normalizedTenderId },
        skipGlobalLoader: true,
        responseHandler: async (response) => response,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch tender document");
      }

      const arrayBuffer = await response.arrayBuffer();
      const detectedContentType = detectContentType(
        arrayBuffer,
        response.headers.get("Content-Type")
      );
      const nextDocumentUrl = URL.createObjectURL(
        new Blob([arrayBuffer], {
          type: detectedContentType || "application/octet-stream",
        })
      );

      if (get().selectedTenderId !== normalizedTenderId) {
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
      if (get().selectedTenderId !== normalizedTenderId) {
        return;
      }

      revokeDocumentUrl(get().documentUrl);

      set({
        documentUrl: null,
        contentType: "",
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch tender document",
      });
    }
  },

  clearHighLightPdf: () => {
    revokeDocumentUrl(get().documentUrl);

    set({
      documentUrl: null,
      contentType: "",
      selectedTenderId: null,
      loading: false,
      error: null,
    });
  },
}));

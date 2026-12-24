import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";

interface CriteriaViewState {
  documentUrl: string | null;
  contentType: string;
  selectedFilePath: string | null;
  previewUrlsByFilePath: Record<string, string>;
  previewLoadingByFilePath: Record<string, boolean>;
  previewErrorsByFilePath: Record<string, string>;
  loading: boolean;
  error: string | null;
  fetchCriteriaViewByFilePath: (
    filePath: string,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
  fetchCriteriaPreviewByFilePath: (
    filePath: string,
    token?: string | null,
    force?: boolean
  ) => Promise<void>;
  clearCriteriaView: () => void;
  clearCriteriaPreviews: () => void;
}

export const getNormalizedFilePath = (filePath: string) =>
  filePath.trim().replace(/^[/\\]+/, "");

export const getCriteriaViewUrl = (filePath: string) => {
  const normalizedFilePath = getNormalizedFilePath(filePath);

  if (!normalizedFilePath) return "";
  if (/^https?:\/\//.test(normalizedFilePath)) return normalizedFilePath;

  const queryParams = new URLSearchParams({ filePath: normalizedFilePath });

  return `${BASEURL}${API_ENDPOINTS.bidders.viewBidder}?${queryParams.toString()}`;
};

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
  const headerText = new TextDecoder().decode(arrayBuffer.slice(0, 1024));
  const normalizedContentType = responseContentType?.split(";")[0].trim() ?? "";

  if (headerText.includes("%PDF-")) return "application/pdf";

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

export const useCriteriaViewStore = create<CriteriaViewState>((set, get) => ({
  documentUrl: null,
  contentType: "",
  selectedFilePath: null,
  previewUrlsByFilePath: {},
  previewLoadingByFilePath: {},
  previewErrorsByFilePath: {},
  loading: false,
  error: null,

  fetchCriteriaViewByFilePath: async (filePath, token, force = false) => {
    const normalizedFilePath = getNormalizedFilePath(filePath);

    if (!normalizedFilePath) {
      get().clearCriteriaView();
      return;
    }

    const { documentUrl, loading, selectedFilePath } = get();

    if (!force && documentUrl && selectedFilePath === normalizedFilePath) {
      return;
    }

    if (!force && loading && selectedFilePath === normalizedFilePath) {
      return;
    }

    set({
      loading: true,
      error: null,
      selectedFilePath: normalizedFilePath,
    });

    try {
      const response = await fetch(getCriteriaViewUrl(normalizedFilePath), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch document");
      }

      const arrayBuffer = await response.arrayBuffer();
      const responseContentType = response.headers.get("Content-Type") ?? "";
      const expectedLength = Number(response.headers.get("Content-Length"));

      if (
        Number.isFinite(expectedLength) &&
        expectedLength > 0 &&
        expectedLength !== arrayBuffer.byteLength
      ) {
        throw new Error(
          `The document response was incomplete: expected ${expectedLength} bytes, received ${arrayBuffer.byteLength}.`
        );
      }

      const detectedContentType = detectContentType(
        arrayBuffer,
        responseContentType
      );

      if (
        detectedContentType === "application/pdf" &&
        !new TextDecoder().decode(arrayBuffer.slice(0, 1024)).includes("%PDF-")
      ) {
        throw new Error(
          `The document endpoint returned ${arrayBuffer.byteLength} bytes with Content-Type ${responseContentType || "unknown"}, but the response is not a PDF.`
        );
      }

      if (arrayBuffer.byteLength === 0) {
        throw new Error("The document endpoint returned an empty file.");
      }

      const nextDocumentUrl = URL.createObjectURL(
        new Blob([arrayBuffer], {
          type: detectedContentType || "application/octet-stream",
        })
      );

      if (get().selectedFilePath !== normalizedFilePath) {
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
      if (get().selectedFilePath !== normalizedFilePath) {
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

  fetchCriteriaPreviewByFilePath: async (filePath, token, force = false) => {
    const normalizedFilePath = getNormalizedFilePath(filePath);

    if (!normalizedFilePath) return;

    const {
      previewUrlsByFilePath,
      previewLoadingByFilePath,
    } = get();

    if (!force && previewUrlsByFilePath[normalizedFilePath]) {
      return;
    }

    if (!force && previewLoadingByFilePath[normalizedFilePath]) {
      return;
    }

    set((state) => ({
      previewLoadingByFilePath: {
        ...state.previewLoadingByFilePath,
        [normalizedFilePath]: true,
      },
      previewErrorsByFilePath: {
        ...state.previewErrorsByFilePath,
        [normalizedFilePath]: "",
      },
    }));

    try {
      const response = await fetch(getCriteriaViewUrl(normalizedFilePath), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch preview");
      }

      const arrayBuffer = await response.arrayBuffer();
      const detectedContentType = detectContentType(
        arrayBuffer,
        response.headers.get("Content-Type")
      );
      const nextPreviewUrl = URL.createObjectURL(
        new Blob([arrayBuffer], {
          type: detectedContentType || "application/octet-stream",
        })
      );
      const previousPreviewUrl = get().previewUrlsByFilePath[normalizedFilePath];

      set((state) => ({
        previewUrlsByFilePath: {
          ...state.previewUrlsByFilePath,
          [normalizedFilePath]: nextPreviewUrl,
        },
        previewLoadingByFilePath: {
          ...state.previewLoadingByFilePath,
          [normalizedFilePath]: false,
        },
        previewErrorsByFilePath: {
          ...state.previewErrorsByFilePath,
          [normalizedFilePath]: "",
        },
      }));

      revokeDocumentUrl(previousPreviewUrl);
    } catch (error) {
      set((state) => ({
        previewLoadingByFilePath: {
          ...state.previewLoadingByFilePath,
          [normalizedFilePath]: false,
        },
        previewErrorsByFilePath: {
          ...state.previewErrorsByFilePath,
          [normalizedFilePath]:
            error instanceof Error ? error.message : "Failed to fetch preview",
        },
      }));
    }
  },

  clearCriteriaView: () => {
    revokeDocumentUrl(get().documentUrl);

    set({
      documentUrl: null,
      contentType: "",
      selectedFilePath: null,
      loading: false,
      error: null,
    });
  },

  clearCriteriaPreviews: () => {
    Object.values(get().previewUrlsByFilePath).forEach(revokeDocumentUrl);

    set({
      previewUrlsByFilePath: {},
      previewLoadingByFilePath: {},
      previewErrorsByFilePath: {},
    });
  },
}));

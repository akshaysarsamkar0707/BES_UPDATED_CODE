import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { http } from '@/services/api/http.service';

export interface PqDocumentItem {
  [key: string]: unknown;
}

export type MappedCriteriaRecord = Record<string, unknown>;

export const getMappedCriteriaList = (
  document: PqDocumentItem | null
): MappedCriteriaRecord[] => {
  const mappedCriteria = document?.mappedCriteria;
  if (!Array.isArray(mappedCriteria)) return [];

  return mappedCriteria.filter(
    (criteria): criteria is MappedCriteriaRecord =>
      Boolean(criteria) && typeof criteria === "object" && !Array.isArray(criteria)
  );
};

const getDocumentCount = (value: unknown) => {
  const count = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 0
    ? count
    : null;
};

const getRecordedPqCriteriaProgress = (criteria: MappedCriteriaRecord) => {
  const manualCount = getDocumentCount(criteria.mannual_doc_count);
  const mandatoryCount = getDocumentCount(criteria.mandetory_doc_count);

  if (manualCount !== null && mandatoryCount !== null) {
    return {
      approvedCount: Math.min(manualCount, mandatoryCount),
      requiredCount: mandatoryCount,
    };
  }

  return null;
};

export const getPqCriteriaProgress = (criteria: MappedCriteriaRecord) => {
  const recordedProgress = getRecordedPqCriteriaProgress(criteria);
  if (recordedProgress) return recordedProgress;

  const { documentsRequired } = criteria;
  if (!documentsRequired || typeof documentsRequired !== "object" || Array.isArray(documentsRequired)) {
    return null;
  }

  const statuses = Object.values(documentsRequired);
  if (statuses.length === 0) return null;

  const approvedCount = statuses.filter((value: unknown) => {
    const status = String(value ?? "Pending");
    return (
      !/not\s+fulfilled|not\s+approved|not\s+accepted|incomplete|pending/i.test(status) &&
      /fulfilled|approved|complete|accepted/i.test(status)
    );
  }).length;

  return { approvedCount, requiredCount: statuses.length };
};

type PqClause = {
  section: "PRE_QUALIFICATION" | "COMMERCIAL";
  clauseNo: string | null;
  title: string | null;
  documentsRequired: unknown;
};

const pqClauseKey = (section: PqClause["section"], clauseNo: unknown, title: unknown) =>
  JSON.stringify([section, clauseNo, title].map((value) => String(value ?? "").trim().toLowerCase()));

export const getRequiredPqDocumentProgress = (
  documents: PqDocumentItem[],
  clauses: PqClause[]
) => {
  const progressByClause = new Map<string, { approvedCount: number; requiredCount: number }>();
  const mappedClauses = new Set<string>();

  for (const document of documents) {
    for (const criteria of getMappedCriteriaList(document)) {
      const type = String(criteria.criteria_type ?? criteria.criteriaType ?? "").toLowerCase();
      const section = type.includes("commercial") ? "COMMERCIAL" : "PRE_QUALIFICATION";

      const key = pqClauseKey(section, criteria.clause_no ?? criteria.clauseNo, criteria.title);
      mappedClauses.add(key);
      const progress = getRecordedPqCriteriaProgress(criteria);
      if (!progress) continue;

      // The server repeats the same approval count on every document mapped to the clause.
      progressByClause.set(key, progress);
    }
  }

  // Older bids may have document reviews without recorded mandatory counts.
  if (progressByClause.size < mappedClauses.size) return null;

  for (const clause of clauses) {
    const key = pqClauseKey(clause.section, clause.clauseNo, clause.title);
    if (mappedClauses.has(key)) continue;

    const requirements = clause.documentsRequired;
    if (requirements && typeof requirements === "object" && !Array.isArray(requirements)) {
      const requiredCount = Object.keys(requirements).length;
      if (requiredCount) progressByClause.set(key, { approvedCount: 0, requiredCount });
    }
  }

  if (!progressByClause.size) return null;

  let approvedCount = 0;
  let requiredCount = 0;
  for (const progress of progressByClause.values()) {
    approvedCount += progress.approvedCount;
    requiredCount += progress.requiredCount;
  }

  return { approvedCount, requiredCount };
};

type PqDocumentListResponse = {
  data?: unknown;
  DATA?: unknown;
  result?: unknown;
  message?: string;
  MESSAGE?: string;
  status?: boolean;
  SUCCESS?: boolean;
};

type PqDocumentListOptions = { force?: boolean; refresh?: boolean };

interface PqDocumentListState {
  pqDocuments: PqDocumentItem[];
  pqScrutinyData: unknown;
  selectedPqDocumentId: string | null;
  loadedVendorDocumentId: string | null;
  lastFetchedVendorDocumentId: string | null;
  loading: boolean;
  error: string | null;
  setSelectedPqDocumentId: (documentId: string | number) => void;
  fetchReadyToReviewPQScrutinyData: (
    vendorDocumentId: string | number,
    token?: string | null,
    options?: PqDocumentListOptions
  ) => Promise<void>;
}

const getDocumentId = (document: PqDocumentItem | undefined) => {
  const id = document?.vendorDocumentWiseCriteriaId ?? document?.id ?? document?.documentId;
  return id == null ? null : String(id);
};

const getDocumentList = (value: unknown): PqDocumentItem[] => {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is PqDocumentItem =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }

  if (!value || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  const listKeys = [
    "documents",
    "documentList",
    "pqDocuments",
    "pqDocumentList",
    "readyToReviewDocuments",
    "vendorDocuments",
    "content",
    "list",
  ];

  for (const key of listKeys) {
    const list = getDocumentList(record[key]);

    if (list.length) return list;
  }

  return [];
};

const keepDocumentPositions = (
  documents: PqDocumentItem[],
  previousDocuments: PqDocumentItem[]
) => {
  const positions = new Map(
    previousDocuments.map((document, index) => [getDocumentId(document), index])
  );
  positions.delete(null);

  const newDocumentPosition = previousDocuments.length;
  return [...documents].sort((first, second) => {
    const firstPosition = positions.get(getDocumentId(first)) ?? newDocumentPosition;
    const secondPosition = positions.get(getDocumentId(second)) ?? newDocumentPosition;
    return firstPosition - secondPosition;
  });
};

let latestDocumentListRequest = 0;

export const usePqDocumentListStore = create<PqDocumentListState>((set, get) => ({
  pqDocuments: [],
  pqScrutinyData: null,
  selectedPqDocumentId: null,
  loadedVendorDocumentId: null,
  lastFetchedVendorDocumentId: null,
  loading: false,
  error: null,

  setSelectedPqDocumentId: (documentId) => {
    set({ selectedPqDocumentId: String(documentId) });
  },

  fetchReadyToReviewPQScrutinyData: async (
    vendorDocumentId,
    token,
    { force = false, refresh = false } = {}
  ) => {
    void token;
    const normalizedVendorDocumentId = String(vendorDocumentId);

    if (!normalizedVendorDocumentId) return;

    const { lastFetchedVendorDocumentId, loadedVendorDocumentId, loading } = get();
    if (refresh && lastFetchedVendorDocumentId !== normalizedVendorDocumentId) return;
    if (!force && !refresh && (lastFetchedVendorDocumentId === normalizedVendorDocumentId || loading)) return;

    const requestId = ++latestDocumentListRequest;
    if (!refresh) {
      set({
        loading: true,
        error: null,
        lastFetchedVendorDocumentId: normalizedVendorDocumentId,
        ...(loadedVendorDocumentId && loadedVendorDocumentId !== normalizedVendorDocumentId
          ? { pqDocuments: [], pqScrutinyData: null, selectedPqDocumentId: null, loadedVendorDocumentId: null }
          : {}),
      });
    }

    try {
      const result = await http.get<PqDocumentListResponse>(`${API_ENDPOINTS.bidderDocumentScrutiny.getReadyToReviewPQScrutinyData}/${encodeURIComponent(normalizedVendorDocumentId)}`, { skipGlobalLoader: true });

      if (requestId !== latestDocumentListRequest) return;

      if (result.status === false || result.SUCCESS === false) {
        throw new Error(
          result.message ??
            result.MESSAGE ??
            "Failed to fetch ready to review documents"
        );
      }

      const responseData = result.data ?? result.DATA ?? result.result ?? result;
      const documents = getDocumentList(responseData);
      const {
        loadedVendorDocumentId,
        pqDocuments: previousDocuments,
        selectedPqDocumentId: selectedDocumentId,
      } = get();
      const pqDocuments = loadedVendorDocumentId === normalizedVendorDocumentId
        ? keepDocumentPositions(documents, previousDocuments)
        : documents;
      const keepSelection = refresh && pqDocuments.some(
        (document) => getDocumentId(document) === selectedDocumentId
      );

      set({
        pqDocuments,
        pqScrutinyData: responseData,
        selectedPqDocumentId: keepSelection ? selectedDocumentId : getDocumentId(pqDocuments[0]),
        loadedVendorDocumentId: normalizedVendorDocumentId,
        loading: false,
        error: null,
      });
    } catch (error) {
      if (requestId !== latestDocumentListRequest) return;
      if (refresh) {
        set({ loading: false });
        return;
      }

      set({
        pqDocuments: [],
        pqScrutinyData: null,
        selectedPqDocumentId: null,
        loadedVendorDocumentId: null,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch ready to review documents",
      });
    }
  },
}));

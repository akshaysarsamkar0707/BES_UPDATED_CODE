import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
// A bidder's clauses with their documents. One store per source:
//   usePrequalificationCriteriaStore -> prequalification_criteria tables
//   useTechnicalCriteriaStore        -> technical_criteria tables
// Both keep a clause's id in technicalCriteriaId and a document's id in
// technicalCriteriaWiseDocumentId, the fields the criteria panels read; the
// pre-qualification ids are copied there when the list is fetched.

export interface TechnicalCriteriaDocument {
	technicalCriteriaWiseDocumentId?: number;
	prequalificationCriteriaWiseDocumentId?: number;
	commercialCriteriaWiseDocumentId?: number;
	documentName?: string | null;
	alternateDocuments?: string[] | null;
	documentStatus?: string | null;
	extractedDocumentName?: string | null;
	extractedDocumentPaths?: string | null;
	extractedDocumentStatus?: string | null;
	extractedCriteriaWiseManuallyDocStatus?: string | null;
}

export interface TechnicalCriteriaItem {
	technicalCriteriaId?: number;
	prequalificationCriteriaId?: number;
	vendorDocumentId?: number;
	clauseNo?: string | null;
	title?: string | null;
	requirement?: string | null;
	aiResult?: string | null;
	manuallyPqScrutinyStatus?: string | null;
	reason?: string | null;
	// What the AI found in each document: document name -> finding.
	documentEvidence?: Record<string, unknown> | null;
	// Marks the AI gave the clause against the tender's marking table; null without marks.
	section?: string | null;
	sectionMaxMarks?: number | null;
	maxMarks?: number | null;
	marksBreakdown?: MarksSlab[] | null;
	awardedMarks?: number | null;
	markingStatus?: string | null;
	markingEvidence?: unknown[] | null;
	markingReason?: string | null;
	// The officer's marks; they stand over awardedMarks. Null: the AI's stand.
	officerMarks?: number | null;
	officerMarksReason?: string | null;
	officerMarksBy?: string | null;
	officerMarksDate?: string | null;
	documents?: TechnicalCriteriaDocument[];
}

export type OfficerMarks = Pick<
	TechnicalCriteriaItem,
	"officerMarks" | "officerMarksReason" | "officerMarksBy" | "officerMarksDate"
>;

// One line of the tender's marking table: "condition -> marks", under an optional group.
export interface MarksSlab {
	group?: string | null;
	condition?: string | null;
	marks?: number | null;
}

interface TechnicalCriteriaResponse {
	data?: unknown;
	DATA?: unknown;
	result?: unknown;
	message?: string;
	MESSAGE?: string;
	status?: boolean;
	SUCCESS?: boolean;
}

interface TechnicalCriteriaState {
	technicalCriteria: TechnicalCriteriaItem[];
	selectedTechnicalCriteriaId: string | null;
	lastFetchedVendorDocumentId: string | null;
	loading: boolean;
	error: string | null;
	setSelectedTechnicalCriteriaId: (technicalCriteriaId: string | number) => void;
	setManualTechnicalCriteriaStatus: (
		technicalCriteriaId: string | number,
		manuallyPqScrutinyStatus: string
	) => void;
	setOfficerMarks: (technicalCriteriaId: string | number, marks: OfficerMarks) => void;
	fetchTechnicalCriteria: (
		vendorDocumentId: string | number,
		token?: string | null,
		force?: boolean
	) => Promise<void>;
	resetTechnicalCriteria: () => void;
}

const getCriteriaList = (value: unknown): TechnicalCriteriaItem[] => {
	if (Array.isArray(value)) {
		return value.filter(
			(item): item is TechnicalCriteriaItem =>
				Boolean(item) && typeof item === "object" && !Array.isArray(item)
		);
	}

	if (!value || typeof value !== "object") return [];

	const record = value as Record<string, unknown>;
	const listKeys = [
		"technicalCriteria",
		"technicalCriteriaList",
		"criteria",
		"content",
		"list",
	];

	for (const key of listKeys) {
		const list = getCriteriaList(record[key]);

		if (list.length) return list;
	}

	return [];
};

const withScreenIds = (criteria: TechnicalCriteriaItem): TechnicalCriteriaItem => ({
	...criteria,
	technicalCriteriaId: criteria.prequalificationCriteriaId ?? criteria.technicalCriteriaId,
	documents: criteria.documents?.map((document) => ({
		...document,
		technicalCriteriaWiseDocumentId:
			document.prequalificationCriteriaWiseDocumentId ??
			document.technicalCriteriaWiseDocumentId,
	})),
});

const createClauseCriteriaStore = (endpoint: string, label: string) => {
	let latestRequest = 0;
	return create<TechnicalCriteriaState>((set, get) => ({
	technicalCriteria: [],
	selectedTechnicalCriteriaId: null,
	lastFetchedVendorDocumentId: null,
	loading: false,
	error: null,

	setSelectedTechnicalCriteriaId: (technicalCriteriaId) => {
		set({ selectedTechnicalCriteriaId: String(technicalCriteriaId) });
	},

	setManualTechnicalCriteriaStatus: (
		technicalCriteriaId,
		manuallyPqScrutinyStatus
	) => {
		const normalizedId = String(technicalCriteriaId);

		set((state) => ({
			technicalCriteria: state.technicalCriteria.map((criteria) =>
				String(criteria.technicalCriteriaId) === normalizedId
					? { ...criteria, manuallyPqScrutinyStatus }
					: criteria
			),
		}));
	},

	setOfficerMarks: (technicalCriteriaId, marks) => {
		const normalizedId = String(technicalCriteriaId);

		set((state) => ({
			technicalCriteria: state.technicalCriteria.map((criteria) =>
				String(criteria.technicalCriteriaId) === normalizedId
					? { ...criteria, ...marks }
					: criteria
			),
		}));
	},

	fetchTechnicalCriteria: async (vendorDocumentId, token, force = false) => {
		const normalizedVendorDocumentId = String(vendorDocumentId);

		if (!normalizedVendorDocumentId) return;

		const { lastFetchedVendorDocumentId, loading } = get();

		if (!force && lastFetchedVendorDocumentId === normalizedVendorDocumentId) {
			return;
		}

		if (!force && loading) {
			return;
		}

		const requestId = ++latestRequest;
		set({
			loading: true,
			error: null,
			lastFetchedVendorDocumentId: normalizedVendorDocumentId,
			...(lastFetchedVendorDocumentId !== normalizedVendorDocumentId ? { technicalCriteria: [], selectedTechnicalCriteriaId: null } : {}),
		});

		try {
			const response = await fetch(
				`${endpoint}${encodeURIComponent(normalizedVendorDocumentId)}`,
				{
					headers: token ? { Authorization: `Bearer ${token}` } : undefined,
				}
			);
			const result = (await response.json()) as TechnicalCriteriaResponse;
			if (requestId !== latestRequest) return;

			if (!response.ok || result.status === false || result.SUCCESS === false) {
				throw new Error(
					result.message ?? result.MESSAGE ?? `Failed to fetch ${label}`
				);
			}

			const technicalCriteria = getCriteriaList(
				result.data ?? result.DATA ?? result.result ?? result
			).map(withScreenIds);
			const firstCriteriaId = technicalCriteria[0]?.technicalCriteriaId;

			set({
				technicalCriteria,
				selectedTechnicalCriteriaId:
					firstCriteriaId === undefined ? null : String(firstCriteriaId),
				loading: false,
				error: null,
			});
		} catch (error) {
			if (requestId !== latestRequest) return;
			set({
				technicalCriteria: [],
				selectedTechnicalCriteriaId: null,
				loading: false,
				error:
					error instanceof Error
						? error.message
						: `Failed to fetch ${label}`,
			});
		}
	},

	resetTechnicalCriteria: () => {
		latestRequest += 1;
		set({
			technicalCriteria: [],
			selectedTechnicalCriteriaId: null,
			lastFetchedVendorDocumentId: null,
			loading: false,
			error: null,
		});
	},
}));
};

export const useTechnicalCriteriaStore = createClauseCriteriaStore(
	`${BASEURL}${API_ENDPOINTS.technicalCriteria.getTechnicalCriteriaData}`,
	"technical criteria"
);

export const usePrequalificationCriteriaStore = createClauseCriteriaStore(
	`${BASEURL}${API_ENDPOINTS.prequalificationCriteria.getPrequalificationCriteriaData}`,
	"pre-qualification criteria"
);

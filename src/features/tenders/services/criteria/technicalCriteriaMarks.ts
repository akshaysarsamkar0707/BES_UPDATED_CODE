import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import type { OfficerMarks } from "./technicalCriteria";

// The officer's marks for one technical clause (technical_criteria.officer_marks*).

interface MarksResponse {
	status?: boolean;
	statusCode?: number;
	message?: string;
	data?: OfficerMarks | null;
}

/**
 * Records the officer's marks for a technical clause; null goes back to the AI's.
 * The server wants a reason when the marks differ from the AI's.
 */
export const saveTechnicalCriteriaMarks = async (
	technicalCriteriaId: string | number,
	officerMarks: number | null,
	reason: string,
	token?: string | null
) => {
	const params = new URLSearchParams({ technicalCriteriaId: String(technicalCriteriaId) });
	if (officerMarks !== null) params.set("officerMarks", String(officerMarks));
	if (reason.trim()) params.set("reason", reason.trim());

	const response = await fetch(
		`${BASEURL}${API_ENDPOINTS.technicalCriteria.updateTechnicalCriteriaMarks}?${params.toString()}`,
		{
			method: "PUT",
			headers: token ? { Authorization: `Bearer ${token}` } : undefined,
		}
	);

	let result: MarksResponse = {};
	try {
		result = (await response.json()) as MarksResponse;
	} catch {
		// Not JSON: the status below says what happened.
	}

	if (!response.ok || result.status === false) {
		throw new Error(result.message ?? `Failed to update the marks (${response.status})`);
	}

	const data = result.data ?? {};
	const marks: OfficerMarks = {
		officerMarks: data.officerMarks ?? null,
		officerMarksReason: data.officerMarksReason ?? null,
		officerMarksBy: data.officerMarksBy ?? null,
		officerMarksDate: data.officerMarksDate ?? null,
	};

	return { message: result.message ?? "Technical criteria marks updated successfully", marks };
};

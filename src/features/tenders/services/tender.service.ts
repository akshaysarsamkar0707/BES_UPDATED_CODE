import { http } from "@/services/api/http.service";
import { API_ENDPOINTS } from "@/services/api/apiEndpoints";
import type { DeleteResponse, TenderRecord } from "../types/tender.types";

function isRecord(value: unknown): value is TenderRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function getTenders(signal: AbortSignal): Promise<TenderRecord[]> {
  const response = await http.get<unknown>(API_ENDPOINTS.tenders.list, { signal, skipGlobalLoader: true });
  const data = isRecord(response) ? response.data : response;
  const list = isRecord(data) ? data.content ?? data.list ?? data.bids ?? data.bidList ?? data.tenders : data;
  return Array.isArray(list) ? list.filter(isRecord) : [];
}

export async function deleteTender(id: string): Promise<void> {
  const result = await http.delete<DeleteResponse | string | undefined>(API_ENDPOINTS.tenders.delete, { query: { tenderDocumentId: id } });
  if (typeof result === "object" && result?.status === false) throw new Error(result.message || "Unable to delete tender.");
}

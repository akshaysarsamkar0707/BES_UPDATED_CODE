import { http } from '@/services/api/http.service';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import type { TenderAnalysisData, TenderAnalysisResponse, TenderHeader, TenderUpdatePayload } from '../types/tender-analysis.types';

export async function getTenderHeader(id: string, signal: AbortSignal): Promise<TenderHeader> {
  const response = await http.get<{ data?: TenderHeader; DATA?: TenderHeader } & TenderHeader>(
    `${API_ENDPOINTS.tenders.header}/${encodeURIComponent(id)}`,
    { signal, skipGlobalLoader: true },
  );
  const header = response.data ?? response.DATA ?? response;
  return { ...header, bidderProcessingStage: header.bidderProcessingStage ?? header.biddeerProcessingStage };
}

export async function getTenderAnalysis(id: string, signal: AbortSignal): Promise<TenderAnalysisData> {
  const response = await http.get<TenderAnalysisResponse>(API_ENDPOINTS.tenders.extractedDetails, {
    query: { extractedDocumentId: id }, signal, skipGlobalLoader: true,
  });
  const value = response.data?.extractedFile ?? response.result;
  let data: unknown = value;
  if (typeof value === 'string') {
    try { data = JSON.parse(value) as unknown; }
    catch { throw new Error('Unable to read extracted tender details.'); }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Extracted tender details were not received.');
  return data as TenderAnalysisData;
}

export async function updateTenderAnalysis(payload: TenderUpdatePayload): Promise<string> {
  const response = await http.put<TenderAnalysisResponse>(API_ENDPOINTS.tenders.updateExtractedData, payload);
  if (response?.status === false) throw new Error(response.message || 'Unable to update tender analysis.');
  return response?.message || 'Tender data updated successfully.';
}

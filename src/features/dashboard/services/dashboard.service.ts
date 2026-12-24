import { http } from '@/services/api/http.service';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import type { ApiResult, LatestActivity, RecentBid, Summary, UpcomingBid, UploadEvent, UploadResult } from '../types/dashboard.types';

const options = (signal: AbortSignal) => ({ signal, skipGlobalLoader: true });
export const dashboardService = {
  summary: (signal: AbortSignal) => http.get<ApiResult<Summary>>(API_ENDPOINTS.dashboard.summary, options(signal)),
  upcoming: (signal: AbortSignal) => http.get<ApiResult<UpcomingBid[]>>(API_ENDPOINTS.dashboard.upcoming, options(signal)),
  recent: (signal: AbortSignal) => http.get<ApiResult<RecentBid[]>>(API_ENDPOINTS.dashboard.recent, options(signal)),
  activity: (signal: AbortSignal) => http.get<ApiResult<LatestActivity>>(API_ENDPOINTS.dashboard.activity, options(signal)),
  upload: (files: File[], onProgress: (event: UploadEvent) => void, signal: AbortSignal) => {
    const body = new FormData();
    files.forEach((file) => body.append('pdf', file));
    return http.postStream<UploadResult | null>(API_ENDPOINTS.dashboard.upload, body, (response) => readUploadStream(response, onProgress), { signal, skipGlobalLoader: true });
  },
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : null;
}

async function readUploadStream(response: Response, onProgress: (event: UploadEvent) => void): Promise<UploadResult | null> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream')) {
    const text = await response.text();
    if (!text.trim()) return null;
    try { return asRecord(JSON.parse(text)) ?? { message: text }; } catch { return { message: text }; }
  }
  if (!response.body) throw new Error('The upload stream is unavailable.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: UploadResult = {};
  let completed = false;
  let failure = '';
  function processBlock(block: string) {
    const lines = block.split(/\r?\n/);
    const eventName = lines.find((line) => line.startsWith('event:'))?.slice(6).trim();
    const dataText = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).replace(/^ /, '')).join('\n');
    if (!eventName) return;
    if (eventName === 'completed') completed = true;
    if (!dataText) return;
    let parsed: unknown = dataText;
    try { parsed = JSON.parse(dataText) as unknown; } catch { /* Text events are valid. */ }
    const data = asRecord(parsed);
    if (eventName.toLowerCase() === 'error' && !failure) failure = typeof data?.message === 'string' ? data.message : dataText;
    if (['tenderDocumentId', 'exreactedDocumentId', 'extractedDocumentId'].includes(eventName)) { result[eventName] = parsed; return; }
    if (data) result = { ...result, ...data };
    const message = typeof data?.message === 'string' ? data.message : dataText;
    if (message === 'Processing completed') return;
    const value = Number(data?.progress ?? data?.percentage ?? 0);
    onProgress({ status: typeof data?.status === 'string' ? data.status : eventName, progress: Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0, message });
  }
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || '';
      blocks.forEach(processBlock);
    }
    buffer += decoder.decode();
    if (buffer.trim()) processBlock(buffer);
  } catch (error) {
    if (failure) throw new Error(failure);
    if (!completed) throw error instanceof Error && error.name === 'AbortError' ? error : new Error('Connection lost. Analysis may continue on the server. Check the Tenders list before uploading again.');
  } finally { reader.releaseLock(); }
  if (failure) throw new Error(failure);
  if (!completed) throw new Error('Connection lost. Analysis may continue on the server. Check the Tenders list before uploading again.');
  return result;
}

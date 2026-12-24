import type { Dispatch, SetStateAction } from "react";
import { errorMessage } from "@/utils/errorParser";
import type { ApiResult, SectionState, UploadResult } from "../types/dashboard.types";

export function initialState<T>(): SectionState<T> { return { data: null, loading: true, error: "", message: "" };}
export async function loadSection<T>(request: Promise<ApiResult<T>>,setState: Dispatch<SetStateAction<SectionState<T>>>,signal: AbortSignal,) {
  try {
    const response = await request;
    if (!signal.aborted)
      setState({
        data: response?.data ?? null,
        loading: false,
        error: "",
        message: response?.message ?? "",
      });
  } catch (error) {
    if (!signal.aborted)
      setState({
        data: null,
        loading: false,
        error: errorMessage(error),
        message: "",
      });
  }
}
export function greeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good Morning"
    : hour < 17
      ? "Good Afternoon"
      : "Good Evening";
}
export function fileError(files: File[]): string {
  if (!files.length)
    return "Please select a PDF or ZIP file before starting analysis.";
  const types = files.map((file) =>
    /\.pdf$/i.test(file.name) ? "pdf" : /\.zip$/i.test(file.name) ? "zip" : "",
  );
  if (types.includes("")) return "Only PDF and ZIP files are allowed.";
  if (types.filter((type) => type === "zip").length > 1)
    return "Only one ZIP file can be uploaded for a tender.";
  if (types.includes("zip") && files.length > 1)
    return "Upload either PDF files or one ZIP file, not both.";
  if (files.some((file) => file.size > 25 * 1024 * 1024))
    return "Each file must be under 25 MB.";
  if (files.reduce((total, file) => total + file.size, 0) > 200 * 1024 * 1024)
    return "The selected files exceed the 200 MB total limit.";
  return "";
}
export function documentId(result: UploadResult | null): string | number | null {
  if (!result) return null;
  const direct = result.tenderDocumentId ?? result.tender_document_id;
  if (typeof direct === "string" || typeof direct === "number") return direct;
  const nested = result.data;
  if (nested && typeof nested === "object") {
    const data = nested as Record<string, unknown>;
    const id = data.tenderDocumentId ?? data.tender_document_id;
    if (typeof id === "string" || typeof id === "number") return id;
  }
  return null;
}

export function reviewPath(result: UploadResult | null): string {
  const params = new URLSearchParams();
  const id = documentId(result);
  if (id !== null) params.set('tenderDocumentId', String(id));
  const extracted = result?.extractedDocumentId ?? result?.exreactedDocumentId;
  if (typeof extracted === 'string' || typeof extracted === 'number') params.set('extractedDocumentId', String(extracted));
  const query = params.toString();
  return query ? `/bid-review?${query}` : '/bid-review';
}

export function validDocumentId(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = String(value).trim();
  return id && id !== 'undefined' && id !== 'null' ? id : null;
}

export function recentReviewPath(tenderDocumentId: unknown, extractedDocumentId: unknown): string {
  const params = new URLSearchParams();
  const tenderId = validDocumentId(tenderDocumentId);
  const extractedId = validDocumentId(extractedDocumentId);
  if (tenderId) params.set('tenderDocumentId', tenderId);
  if (extractedId) params.set('extractedDocumentId', extractedId);
  const query = params.toString();
  return query ? `/bid-review?${query}` : '/bid-review';
}

export function uploadedAnalysis(result: UploadResult | null): Record<string, unknown> | null {
  for (const value of [result?.result, result?.data]) {
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  }
  return null;
}

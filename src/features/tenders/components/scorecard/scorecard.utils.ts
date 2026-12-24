import type { Scoring } from './scoringTypes';

export const SCORECARD_ROUTE = '/scorecard';

export function isScoringFrozen(data: Scoring | null, busy: boolean): boolean {
  return busy || data?.job.status === 'RUNNING' || Boolean(data?.closed) || Boolean(data?.decision?.finalisedDate);
}

export function scorecardPath(tenderDocumentId: string): string {
  return `${SCORECARD_ROUTE}?tenderDocumentId=${encodeURIComponent(tenderDocumentId)}`;
}

export function scorecardReviewPath(tenderDocumentId: string, vendorDocumentId: number, fileName: string | null): string {
  const params = new URLSearchParams({ tenderDocumentId, vendorDocumentId: String(vendorDocumentId), fileName: fileName ?? '' });
  return `/mapping-criteria?${params.toString()}`;
}

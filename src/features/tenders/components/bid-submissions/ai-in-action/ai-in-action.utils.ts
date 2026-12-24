export function bidderListPath(tenderDocumentId: string | null): string {
  return tenderDocumentId
    ? `/bidder-main?tenderDocumentId=${encodeURIComponent(tenderDocumentId)}`
    : '/bidder-main';
}

export function documentScrutinyPath(tenderDocumentId: string | null, vendorDocumentId: string, fileName?: string, totalElapsed?: string): string {
  const params = new URLSearchParams();
  if (tenderDocumentId) params.set('tenderDocumentId', tenderDocumentId);
  params.set('vendorDocumentId', vendorDocumentId);
  if (fileName) params.set('fileName', fileName);
  if (totalElapsed) params.set('totalElapsed', totalElapsed);
  return `/bidder-document-scrutiny?${params.toString()}`;
}

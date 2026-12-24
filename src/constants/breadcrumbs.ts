import type { BreadcrumbItem, BreadcrumbRoute } from '@/types/breadcrumb.type';

const TENDERS: BreadcrumbItem = { label: 'Tenders', path: '/tenders' };
const BIDDERS: BreadcrumbItem = { label: 'Bidders', path: '/bidder-main' };
const BIDS: BreadcrumbItem = { label: 'Bids', path: '/bidder-main' };

export const BREADCRUMB_ROUTES: Record<string, BreadcrumbRoute> = {
  '/dashboard': { label: 'Home' },
  '/tenders': { label: 'Tenders' },
  '/bid-review': { label: 'Tender Analysis', parents: [TENDERS] },
  '/bidder-main': { label: 'Bidders', parents: [TENDERS] },
  '/ai-in-action': { label: 'AI In Action', parents: [TENDERS, BIDS] },
  '/bidder-document-scrutiny': { label: 'PQ Scrutiny', parents: [TENDERS, BIDS] },
  '/mapping-criteria': { label: 'Criteria Mapping', parents: [TENDERS, BIDS, { label: 'PQ Scrutiny', path: '/bidder-document-scrutiny' }] },
  '/commpare-sheet': { label: 'Compare Sheet', parents: [TENDERS, BIDDERS] },
  '/compare-sheet': { label: 'Compare Sheet', parents: [TENDERS, BIDDERS] },
  '/scorecard': { label: 'Scorecard', parents: [TENDERS, BIDDERS] },
};

export const BREADCRUMB_QUERY_PARAMS: Record<string, string[]> = {
  '/bidder-main': ['tenderDocumentId'],
  '/ai-in-action': ['tenderDocumentId', 'bidderId'],
  '/bidder-document-scrutiny': ['tenderDocumentId', 'vendorDocumentId', 'fileName'],
  '/mapping-criteria': ['tenderDocumentId', 'vendorDocumentId', 'fileName'],
  '/commpare-sheet': ['tenderDocumentId'],
  '/compare-sheet': ['tenderDocumentId'],
};

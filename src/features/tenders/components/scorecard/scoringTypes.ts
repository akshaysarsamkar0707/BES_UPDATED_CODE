// What GET /vendor/scoring returns, and how each selection method reads.

export type SelectionMethod = "L1" | "LCBS" | "QCBS" | "QBS" | "FBS" | "CQS" | "SSS";

export const methods: Record<
  SelectionMethod,
  { label: string; rule: string; usesMarks: boolean; usesPrice: boolean; rank: "L" | "H" }
> = {
  L1: {
    label: "L1: lowest price",
    rule: "Lowest price among the bids that qualify.",
    usesMarks: false,
    usesPrice: true,
    rank: "L",
  },
  LCBS: {
    label: "LCBS: least cost",
    rule: "Lowest price among the bids that reach the minimum technical marks.",
    usesMarks: true,
    usesPrice: true,
    rank: "L",
  },
  QCBS: {
    label: "QCBS: quality and cost",
    rule: "Highest total of weighted technical score and weighted price score.",
    usesMarks: true,
    usesPrice: true,
    rank: "H",
  },
  QBS: {
    label: "QBS: quality",
    rule: "Highest technical score; only that bidder's price is opened.",
    usesMarks: true,
    usesPrice: true,
    rank: "H",
  },
  FBS: {
    label: "FBS: fixed budget",
    rule: "Highest technical score among the prices within the budget.",
    usesMarks: true,
    usesPrice: true,
    rank: "H",
  },
  CQS: {
    label: "CQS: consultants' qualification",
    rule: "Ranked on qualifications; prices are not compared.",
    usesMarks: true,
    usesPrice: false,
    rank: "H",
  },
  SSS: {
    label: "Single source or nomination",
    rule: "Nothing is compared; the method is recorded.",
    usesMarks: false,
    usesPrice: false,
    rank: "H",
  },
};

export type CriterionType = "slab" | "sum_slab" | "count_slab" | "committee" | "judgement";

export const criterionTypes: Record<CriterionType, string> = {
  slab: "Slab",
  sum_slab: "Sum, then slab",
  count_slab: "Count slab",
  committee: "Committee",
  judgement: "Judged",
};

// Both ends belong to the range; a null max means "and above".
export interface Slab {
  label: string;
  min: number | null;
  max: number | null;
  marks: number;
}

export interface ProjectRule {
  count: number;
  minEach: number;
}

export interface Head {
  label: string;
  marks: number | null;
}

export interface Criterion {
  // Empty for a line the officer has just added.
  key: string | null;
  code: string;
  group: string;
  groupMarks: number | null;
  title: string;
  requirement: string;
  maxMarks: number;
  type: CriterionType;
  unit: string;
  slabs: Slab[];
  projectRules: ProjectRule[];
  windowYears: number | null;
  heads: Head[];
  // A bidder who misses this presentation is rejected.
  absentRejects: boolean;
  proof: string;
  clause: string;
  // "tender": quoted words and figure were found on the page. "check": they were not.
  source: "tender" | "check" | "officer";
  quote: string;
  page: number | null;
}

export interface Scheme {
  method: SelectionMethod | null;
  methodQuote: string;
  methodPage: number | null;
  methodClause: string;
  technicalWeight: number | null;
  financialWeight: number | null;
  // True: technical marks are measured against the best bid. False: used as scored.
  relativeTechnical: boolean | null;
  minimumMarks: number | null;
  totalMarks: number | null;
  budget: number | null;
  tieRule?: string | null;
  criteria: Criterion[];
}

export interface Fact {
  label: string;
  value: number | null;
  year: number | null;
  include: boolean;
  excludeReason: string;
  judgement: boolean;
  proofMissing: boolean;
  member: string;
  quote: string;
  // Null when the quoted words were not found in the bid.
  page: number | null;
}

export interface MemberScore {
  member: string;
  heads: Record<string, number>;
  total: number;
}

export type MarkStatus = "MET" | "REVIEW" | "ZERO" | "PENDING";

export interface Mark {
  key: string;
  marks: number | null;
  status: MarkStatus;
  aiMarks: number | null;
  aiReason: string;
  confidence: number | null;
  conflict: boolean;
  // How the figure was reached: the rule applied and the slab it fell in.
  rule: string;
  slab: string;
  facts: Fact[];
  members: MemberScore[];
  absent: boolean;
  officerMarks: number | null;
  officerReason: string | null;
  officerName: string | null;
  // Given under a scheme that has since been reopened.
  stale: boolean;
}

export interface MarkedBidder {
  vendorDocumentId: number;
  vendorCompanyName: string | null;
  decision: "QUALIFY" | "DISQUALIFY" | null;
  processed: boolean;
  outdated: boolean;
  technical: number | null;
  complete: boolean;
  passed: boolean | null;
  toReview: number;
  priceAllowed: boolean;
  priceNote: string | null;
  price: number | null;
  priceEnteredBy: string | null;
  technicalScore: number | null;
  priceScore: number | null;
  composite: number | null;
  position: number | null;
  error: string | null;
  unreadPages: string | null;
  filePath: string | null;
  marks: Mark[];
  reviewEligibility?: "READY" | "REVIEW_PENDING" | "COMMERCIAL_PENDING" | "COMMERCIAL_FAILED" | "DISQUALIFIED" | null;
}

export interface Scoring {
  tenderDocumentId: number;
  // A closed tender's evaluation can be read but not changed.
  closed: boolean;
  stage: "NONE" | "DRAFT" | "TECHNICAL" | "PRICE";
  scheme: Scheme | null;
  // Places where the draft does not add up.
  flags: string[];
  progress: {
    lockedBy: string | null;
    lockedDate: string | null;
    technicalClosedBy: string | null;
    technicalClosedDate: string | null;
    blockers: string[];
  };
  job: { status: "RUNNING" | "IDLE" | "FAILED"; message: string | null };
  bidders: MarkedBidder[];
  decision: {
    aiPick: number | null;
    officerPick: number | null;
    reason: string | null;
    finalisedBy: string | null;
    finalisedDate: string | null;
    warnings: string[];
  } | null;
  summary: string | null;
  log: { at: string; by: string; action: string; detail: string }[];
}

export interface PriceReading {
  figures: number | null;
  words: number | null;
  amount: number | null;
  page: number | null;
  quote: string;
  note: string;
}

export const bidderLabel = (bidder: MarkedBidder) =>
  bidder.vendorCompanyName || `Bid ${bidder.vendorDocumentId}`;

export const technicalTotal = (scheme: Scheme) =>
  Math.round(scheme.criteria.reduce((sum, c) => sum + c.maxMarks, 0) * 100) / 100;

// "H1", "L2": the method says which letter ranks carry.
export const standingOf = (scheme: Scheme | null, bidder: MarkedBidder) =>
  scheme?.method && bidder.position ? `${methods[scheme.method].rank}${bidder.position}` : null;

export const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

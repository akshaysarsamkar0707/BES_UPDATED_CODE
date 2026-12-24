/*
 * The scoring rule, in one place.
 *
 * Every clause counts equally: met = 1, partly met = 0.5, not met = 0.
 * An officer's decision replaces the AI finding. A clause nobody has assessed
 * is left out of the score and reported, rather than counted for or against.
 */
export type Section = "PRE_QUALIFICATION" | "COMMERCIAL";
export type Verdict = "met" | "partial" | "notMet" | "unassessed";
export type Standing = "meets" | "review" | "gaps" | "none";
export type OfficerStatus = "APPROVED" | "REJECTED" | "FLAG" | null;

export interface ScorecardClause {
  section: Section;
  clauseNo: string | null;
  title: string | null;
  requirement: string | null;
  aiResult: string | null;
  reason: string | null;
  documentEvidence: unknown;
  documentsRequired: unknown;
  officerStatus: OfficerStatus;
  officerName: string | null;
}

export interface ScorecardDocument {
  documentName: string | null;
  aiResult: string | null;
  officerStatus: OfficerStatus;
}

export interface ScorecardBidder {
  vendorDocumentId: number;
  vendorCompanyName: string | null;
  fileName: string | null;
  uploadStatus: string | null;
  finalQualifyingStatus: string | null;
  finalComment: string | null;
  clauses: ScorecardClause[];
  documents: ScorecardDocument[];
}

export interface AssessedClause extends ScorecardClause {
  // Identifies the same tender clause across bidders.
  key: string;
  verdict: Verdict;
}

export interface Tally {
  met: number;
  partial: number;
  notMet: number;
  unassessed: number;
  total: number;
  // 0-100, or null when nothing has been assessed.
  score: number | null;
}

export interface BidderScore extends Tally {
  bidder: ScorecardBidder;
  name: string;
  assessed: AssessedClause[];
  bySection: Record<Section, Tally>;
  documentsAccepted: number;
  awaitingOfficer: number;
  standing: Standing;
  disqualified: boolean;
  // Position by score; null for disqualified or unscored bidders.
  rank: number | null;
}

export const sectionLabels: Record<Section, string> = {
  PRE_QUALIFICATION: "Pre-qualification",
  COMMERCIAL: "Commercial",
};

export const verdictLabels: Record<Verdict, string> = {
  met: "Met",
  partial: "Partly met",
  notMet: "Not met",
  unassessed: "Not assessed",
};

export const standingLabels: Record<Standing, string> = {
  meets: "Meets every clause",
  review: "Needs officer review",
  gaps: "Has unmet clauses",
  none: "No clauses assessed",
};

const verdictFromAi = (result: string | null): Verdict => {
  const text = (result ?? "").toLowerCase();

  // Order matters: "Not Evaluated" and "Not Fulfilled" both contain "not".
  if (!text.trim() || text.includes("not evaluated")) return "unassessed";
  if (text.includes("partial")) return "partial";
  if (/not\s+(fulfil|met|approv|qualif)|reject|fail/.test(text)) return "notMet";
  if (/fulfil|approv|\bmet\b|pass|qualif/.test(text)) return "met";

  return "unassessed";
};

export const verdictOf = (clause: ScorecardClause): Verdict => {
  if (clause.officerStatus === "APPROVED") return "met";
  if (clause.officerStatus === "REJECTED") return "notMet";

  return verdictFromAi(clause.aiResult);
};

export const documentAccepted = (document: ScorecardDocument) =>
  document.officerStatus === "APPROVED" ||
  (document.officerStatus !== "REJECTED" && verdictFromAi(document.aiResult) === "met");

const tally = (clauses: AssessedClause[]): Tally => {
  const count = (verdict: Verdict) =>
    clauses.filter((clause) => clause.verdict === verdict).length;
  const met = count("met");
  const partial = count("partial");
  const notMet = count("notMet");
  const assessed = met + partial + notMet;

  return {
    met,
    partial,
    notMet,
    unassessed: count("unassessed"),
    total: clauses.length,
    score: assessed ? Math.round(((met + partial * 0.5) / assessed) * 100) : null,
  };
};

const withKeys = (clauses: ScorecardClause[]): AssessedClause[] => {
  const seen = new Map<string, number>();

  return clauses.map((clause) => {
    const base = [clause.section, clause.clauseNo, clause.title]
      .map((part) => (part ?? "").toLowerCase().replace(/\s+/g, " ").trim())
      .join("|");
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);

    return { ...clause, key: `${base}|${repeat}`, verdict: verdictOf(clause) };
  });
};

export const bidderName = (bidder: ScorecardBidder) =>
  bidder.vendorCompanyName?.trim() ||
  bidder.fileName?.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim() ||
  `Bidder ${bidder.vendorDocumentId}`;

export const isStillProcessing = (bidder: ScorecardBidder) =>
  bidder.uploadStatus === "QUEUED" || bidder.uploadStatus === "PROCESSING";

const scoreBidder = (bidder: ScorecardBidder): BidderScore => {
  const assessed = withKeys(bidder.clauses);
  const totals = tally(assessed);
  const section = (name: Section) =>
    tally(assessed.filter((clause) => clause.section === name));

  return {
    ...totals,
    bidder,
    name: bidderName(bidder),
    assessed,
    bySection: {
      PRE_QUALIFICATION: section("PRE_QUALIFICATION"),
      COMMERCIAL: section("COMMERCIAL"),
    },
    documentsAccepted: bidder.documents.filter(documentAccepted).length,
    // Flagged, or short of "met" with no officer decision yet.
    awaitingOfficer: assessed.filter(
      (clause) =>
        clause.officerStatus === "FLAG" ||
        (!clause.officerStatus && clause.verdict !== "met")
    ).length,
    standing: !totals.total
      ? "none"
      : totals.notMet
        ? "gaps"
        : totals.partial ||
            totals.unassessed ||
            assessed.some((clause) => clause.officerStatus === "FLAG")
          ? "review"
          : "meets",
    disqualified: bidder.finalQualifyingStatus === "DISQUALIFY",
    rank: null,
  };
};

const compare = (a: BidderScore, b: BidderScore) =>
  Number(a.disqualified) - Number(b.disqualified) ||
  (b.score ?? -1) - (a.score ?? -1) ||
  a.notMet - b.notMet ||
  a.name.localeCompare(b.name);

// Finished bidders, best first. Equal score and equal gaps share a position.
export const rankBidders = (bidders: ScorecardBidder[]): BidderScore[] => {
  const scores = bidders
    .filter((bidder) => !isStillProcessing(bidder) && bidder.uploadStatus !== "FAILED")
    .map(scoreBidder)
    .sort(compare);

  let position = 0;
  let previous: BidderScore | null = null;

  scores.forEach((entry) => {
    if (entry.disqualified || entry.score === null) return;

    position += 1;
    entry.rank =
      previous && previous.score === entry.score && previous.notMet === entry.notMet
        ? previous.rank
        : position;
    previous = entry;
  });

  return scores;
};

export interface ClauseRow {
  key: string;
  section: Section;
  clauseNo: string | null;
  title: string | null;
  // One entry per bidder, in the order given; undefined if not assessed for them.
  cells: (AssessedClause | undefined)[];
}

const clauseOrder = (value: string | null) =>
  (value ?? "").trim() || "￿";

export const clauseRows = (scores: BidderScore[]): ClauseRow[] => {
  const rows = new Map<string, ClauseRow>();

  scores.forEach((entry, column) => {
    entry.assessed.forEach((clause) => {
      let row = rows.get(clause.key);

      if (!row) {
        row = {
          key: clause.key,
          section: clause.section,
          clauseNo: clause.clauseNo,
          title: clause.title,
          cells: Array.from({ length: scores.length }),
        };
        rows.set(clause.key, row);
      }

      row.cells[column] = clause;
    });
  });

  return [...rows.values()].sort(
    (a, b) =>
      Number(a.section === "COMMERCIAL") - Number(b.section === "COMMERCIAL") ||
      clauseOrder(a.clauseNo).localeCompare(clauseOrder(b.clauseNo), undefined, {
        numeric: true,
      })
  );
};

// Spreadsheets run cells starting with these characters as formulas.
const csvCell = (value: string | number | null | undefined) => {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;

  return `"${safe.replace(/"/g, '""')}"`;
};

export const toCsv = (scores: BidderScore[], rows: ClauseRow[]) => {
  const names = scores.map((entry) => entry.name);
  const line = (cells: (string | number | null | undefined)[]) =>
    cells.map(csvCell).join(",");

  return [
    line(["Bidder scorecard"]),
    line(["", "", "", ...names]),
    line(["Score (%)", "", "", ...scores.map((entry) => entry.score ?? "-")]),
    line(["Standing", "", "", ...scores.map((entry) => standingLabels[entry.standing])]),
    line([
      "Officer decision",
      "",
      "",
      ...scores.map((entry) => entry.bidder.finalQualifyingStatus ?? "Pending"),
    ]),
    "",
    line(["Section", "Clause", "Requirement", ...names]),
    ...rows.map((row) =>
      line([
        sectionLabels[row.section],
        row.clauseNo,
        row.title,
        ...row.cells.map((cell) => (cell ? verdictLabels[cell.verdict] : "-")),
      ])
    ),
  ].join("\r\n");
};

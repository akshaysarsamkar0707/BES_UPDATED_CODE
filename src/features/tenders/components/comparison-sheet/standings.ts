import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { useEffect, useState } from "react";

import { authenticatedGet } from '@/services/api/http.service';
import type { BidEvaluationScheme } from "../../services/tender/bidExtractedInfoStore";
import type { BidderComparison } from "../../services/bidders/comparisonSheetStore";

/*
 * Bidder standings on the compare sheet. The rules are those of the closing
 * comparison workbook (Ranking sheet), so the screen and the Excel export agree:
 *
 *   gate       Qualified when not disqualified by the officer and T >= the technical gate
 *   price      opened only for a Qualified bidder; the others stay sealed
 *   LCBS rank  L1, L2 … by price, lowest first
 *   QCBS rank  H1, H2 … by F = tw% × T + fw% × C, where C = 100 × lowest qualified price ÷ price
 *   no ranks   until every Qualified bidder has a price
 */

export type Method = "LCBS" | "QCBS";
export type Gate = "Qualified" | "Below gate" | "Failed PQ" | "Marks pending";

export interface Standing {
  bidder: BidderComparison;
  index: number;
  id: string;
  name: string;
  /** Sum of the officer's marks, else the AI's, per clause. */
  marks: number | null;
  outOf: number;
  hasClauses: boolean;
  /** Every clause carries marks. */
  complete: boolean;
  /** Not disqualified by the officer. */
  pqPassed: boolean;
  gate: Gate;
  /** Only for a Qualified bidder. */
  price: number | null;
  currency: string;
  amountsMatch: boolean | null;
  technicalRank: number | null;
  /** QCBS only. */
  technicalUsed: number | null;
  priceScore: number | null;
  finalScore: number | null;
  rank: number | null;
  rankLabel: string;
  result: string;
}

export interface Standings {
  method: Method;
  threshold: number | null;
  total: number | null;
  technicalWeight: number | null;
  financialWeight: number | null;
  normalise: boolean;
  status: string;
  rows: Standing[];
  winner: Standing | null;
}

export const toNumber = (value: unknown): number | null => {
  if (value == null || String(value).trim() === "") return null;
  const parsed = Number(String(value).replace(/[%,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};

/** "80%", "80" and "0.8" all mean 80. */
const toPercent = (value: unknown): number | null => {
  const parsed = toNumber(value);
  if (parsed === null) return null;
  return parsed > 0 && parsed <= 1 ? parsed * 100 : parsed;
};

export const methodOf = (scheme?: BidEvaluationScheme | null): Method =>
  /qcbs|quality\s*(?:and|&|cum)\s*cost/i.test(scheme?.selection_method ?? "") ? "QCBS" : "LCBS";

export const bidderName = (bidder: BidderComparison) =>
  bidder.vendorCompanyName?.trim() ||
  (bidder.fileName ?? "").replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim() ||
  "Bidder";

export const computeStandings = (
  bidders: BidderComparison[],
  scheme: BidEvaluationScheme | null | undefined,
  normalise = false
): Standings => {
  const method = methodOf(scheme);
  const threshold = toNumber(scheme?.minimum_technical_score);
  const total = toNumber(scheme?.total_technical_marks);
  const technicalWeight = method === "QCBS" ? toPercent(scheme?.technical_weightage) : null;
  const financialWeight = method === "QCBS" ? toPercent(scheme?.financial_weightage) : null;

  const rows: Standing[] = bidders.map((bidder, index) => {
    const allCriteria = bidder.technical?.criteria ?? [];
    const clauses = allCriteria.filter((clause) => typeof clause.maxMarks === "number");
    const scored = clauses.some((clause) => clause.officerMarks != null || clause.awardedMarks != null);
    const marks = scored
      ? Math.round(clauses.reduce((sum, clause) => sum + (clause.officerMarks ?? clause.awardedMarks ?? 0), 0) * 100) / 100
      : null;
    const outOf = Math.round(clauses.reduce((sum, clause) => sum + (clause.maxMarks ?? 0), 0) * 100) / 100;
    const complete = clauses.length > 0 && clauses.length === allCriteria.length &&
      clauses.every((clause) => clause.officerMarks != null || clause.awardedMarks != null) &&
      (total === null || Math.abs(outOf - total) < 0.001);
    const pqPassed = String(bidder.finalQualifyingStatus ?? "").toUpperCase() !== "DISQUALIFY";
    const gate: Gate = !pqPassed ? "Failed PQ"
      : !complete || marks === null || threshold === null ? "Marks pending"
        : marks >= threshold ? "Qualified" : "Below gate";
    const price = gate === "Qualified" ? toNumber(bidder.financialPrice) : null;

    return {
      bidder, index, id: String(bidder.vendorDocumentId ?? index), name: bidderName(bidder),
      marks, outOf, hasClauses: clauses.length > 0, complete, pqPassed, gate,
      price: price !== null && price > 0 ? price : null,
      currency: bidder.financialCurrency?.trim() || "INR",
      amountsMatch: bidder.financialAmountsMatch ?? null,
      technicalRank: null, technicalUsed: null, priceScore: null, finalScore: null,
      rank: null, rankLabel: "-", result: "",
    };
  });

  const qualified = rows.filter((row) => row.gate === "Qualified");
  const waitingForPrice = qualified.some((row) => row.price === null);
  const bestMarks = Math.max(0, ...qualified.map((row) => row.marks ?? 0));
  const lowestPrice = Math.min(...qualified.flatMap((row) => (row.price === null ? [] : [row.price])));

  for (const row of qualified) {
    row.technicalRank = qualified.filter((other) => (other.marks ?? 0) > (row.marks ?? 0)).length + 1;
    if (method === "QCBS") {
      row.technicalUsed = normalise && bestMarks > 0 ? ((row.marks ?? 0) / bestMarks) * 100 : row.marks;
      row.priceScore = row.price !== null ? (lowestPrice / row.price) * 100 : null;
      row.finalScore = row.priceScore === null || technicalWeight === null || financialWeight === null
        ? null
        : (technicalWeight / 100) * (row.technicalUsed ?? 0) + (financialWeight / 100) * row.priceScore;
    }
  }
  if (!waitingForPrice) {
    for (const row of qualified) {
      row.rank = method === "QCBS"
        ? row.finalScore === null ? null
          : qualified.filter((other) => (other.finalScore ?? -Infinity) > (row.finalScore ?? -Infinity)).length + 1
        : qualified.filter((other) => (other.price ?? Infinity) < (row.price ?? Infinity)).length + 1;
      row.rankLabel = row.rank === null ? "-" : `${method === "QCBS" ? "H" : "L"}${row.rank}`;
    }
  }

  const firsts = qualified.filter((row) => row.rank === 1).length;
  const status = qualified.length === 0 ? "No bidder above the gate"
    : waitingForPrice ? "Waiting for prices"
      : firsts > 1 ? "Tie - refer to committee" : "Ranked";

  for (const row of rows) {
    row.result = row.gate === "Failed PQ" ? "Out - failed pre-qualification"
      : row.gate === "Below gate" ? "Out - below gate, price sealed"
        : row.gate === "Marks pending" ? (threshold === null ? "Technical gate not set" : "Technical marks pending")
          : row.rank === null ? (row.price === null ? "Waiting for price" : "Waiting for other prices")
            : row.rank === 1 && status === "Ranked" ? "Recommended winner"
              : row.rank === 1 ? "Tie - refer to committee" : "Qualified";
  }

  rows.sort((a, b) =>
    (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) ||
    (b.marks ?? -Infinity) - (a.marks ?? -Infinity) ||
    a.index - b.index);

  return {
    method, threshold, total, technicalWeight, financialWeight, normalise, status, rows,
    winner: status === "Ranked" ? qualified.find((row) => row.rank === 1) ?? null : null,
  };
};

export const formatPrice = (value: number, currency = "INR") => {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`;
  }
};

export type SchemeState = { tenderId: string; scheme: BidEvaluationScheme | null; error: string | null };

/** The tender's evaluation scheme, as Tender Analysis extracted it. */
export const useEvaluationScheme = (tenderDocumentId: string | null, token: string | null | undefined) => {
  const [state, setState] = useState<SchemeState | null>(null);

  useEffect(() => {
    if (!tenderDocumentId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await authenticatedGet(
          `${API_ENDPOINTS.tenders.getBidderDocumentComplianceAnalysis}/${encodeURIComponent(tenderDocumentId)}`,
          token
        );
        if (!response.ok) throw new Error("Tender evaluation details are unavailable.");
        const result = await response.json() as { evaluation_scheme?: BidEvaluationScheme | null };
        if (!cancelled) setState({ tenderId: tenderDocumentId, scheme: result.evaluation_scheme ?? null, error: null });
      } catch (error) {
        if (!cancelled) setState({ tenderId: tenderDocumentId, scheme: null,
          error: error instanceof Error ? error.message : "Tender evaluation details are unavailable." });
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [tenderDocumentId, token]);

  return state?.tenderId === tenderDocumentId ? state : null;
};

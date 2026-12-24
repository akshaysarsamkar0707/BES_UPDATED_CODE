import { useEffect, useMemo } from "react";

import { useBidderScorecardStore } from "../../services/bidders/bidderScorecardStore";
import { useBidScoringStore } from "../../services/bidders/bidScoringStore";
import { rankBidders } from "./scoring";
import { standingOf, technicalTotal, methods } from "./scoringTypes";

/** One bid's figures, worded the same on every screen that shows them. */
export interface BidFigures {
  // Share of clauses met, from the pre-qualification and commercial assessment.
  compliance: { percent: number | null; met: number; total: number } | null;
  // Null when this tender's method awards no marks.
  technical: {
    marks: number | null;
    outOf: number;
    minimum: number | null;
    passed: boolean | null;
    complete: boolean;
  } | null;
  // "H1", "L2" and so on, once the technical stage is closed and prices are in.
  standing: string | null;
  composite: number | null;
  schemeLocked: boolean;
}

/**
 * Looks up any bid of a tender. Both sources are fetched here so a screen only
 * has to name the tender; changing refreshKey fetches them again.
 */
export const useBidScores = (
  tenderDocumentId: string | null | undefined,
  token: string | null,
  refreshKey?: unknown
) => {
  const fetchScorecard = useBidderScorecardStore((state) => state.fetchScorecard);
  const bidders = useBidderScorecardStore((state) => state.bidders);
  const scorecardTenderId = useBidderScorecardStore((state) => state.tenderDocumentId);
  const fetchScoring = useBidScoringStore((state) => state.fetchScoring);
  const scoring = useBidScoringStore((state) => state.data);

  useEffect(() => {
    if (!tenderDocumentId) return;

    fetchScorecard(tenderDocumentId, token);
    fetchScoring(tenderDocumentId, token);
  }, [fetchScorecard, fetchScoring, tenderDocumentId, token, refreshKey]);

  const compliance = useMemo(() => rankBidders(scorecardTenderId === String(tenderDocumentId) ? bidders : []), [bidders, scorecardTenderId, tenderDocumentId]);

  return useMemo(() => {
    const current =
      scoring && String(scoring.tenderDocumentId) === String(tenderDocumentId) ? scoring : null;
    const scheme = current?.scheme ?? null;
    const method = scheme?.method ? methods[scheme.method] : null;
    const schemeLocked = current?.stage === "TECHNICAL" || current?.stage === "PRICE";
    const criteria = schemeLocked && method?.usesMarks ? (scheme?.criteria ?? []) : [];
    const outOf = scheme && criteria.length ? technicalTotal(scheme) : 0;

    return (vendorDocumentId: string | number | null | undefined): BidFigures | null => {
      const id = Number(vendorDocumentId);
      if (!id) return null;

      const clauses = compliance.find((entry) => entry.bidder.vendorDocumentId === id);
      const marked = current?.bidders.find((b) => b.vendorDocumentId === id);

      return {
        compliance: clauses?.total
          ? { percent: clauses.score, met: clauses.met, total: clauses.total }
          : null,
        technical: criteria.length
          ? {
              marks: marked?.technical ?? null,
              outOf,
              minimum: scheme?.minimumMarks ?? null,
              passed: marked?.passed ?? null,
              complete: marked?.complete ?? false,
            }
          : null,
        standing: marked ? standingOf(scheme, marked) : null,
        composite: marked?.composite ?? null,
        schemeLocked,
      };
    };
  }, [compliance, scoring, tenderDocumentId]);
};

import type { TechnicalCriteriaItem } from "../../../services/criteria/technicalCriteria";

// Marks of a bid's technical clauses against the tender's marking table: the AI's
// (awardedMarks), or the officer's where given (officerMarks).

export const figure = (value: number) => String(Math.round(value * 100) / 100);

export const hasMarks = (clause: TechnicalCriteriaItem) => typeof clause.maxMarks === "number";

export const hasOfficerMarks = (clause: TechnicalCriteriaItem) =>
  typeof clause.officerMarks === "number";

/** The marks that count: the officer's where given, else the AI's. */
export const scoreOf = (clause: TechnicalCriteriaItem) =>
  clause.officerMarks ?? clause.awardedMarks ?? 0;

export const marksOf = (clause: TechnicalCriteriaItem) =>
  `${figure(scoreOf(clause))} / ${figure(clause.maxMarks ?? 0)}`;

/** The bid's technical marks, or null when no clause carries marks. */
export const clauseMarks = (clauses: TechnicalCriteriaItem[]) => {
  const marked = clauses.filter(hasMarks);
  if (!marked.length) return null;

  return {
    awarded: Math.round(marked.reduce((sum, c) => sum + scoreOf(c), 0) * 100) / 100,
    outOf: Math.round(marked.reduce((sum, c) => sum + (c.maxMarks ?? 0), 0) * 100) / 100,
  };
};

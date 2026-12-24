import AppButton from "../shared/appbutton/AppButton";
import { methods } from "../scorecard/scoringTypes";
import { useScoring } from "../scorecard/useScoring";
import styles from "../../pages/comparison-sheet/CompareSheet.module.scss";
import type { BidderComparisonCriteria } from "../../services/bidders/comparisonSheetStore";

interface Props {
  tenderDocumentId: string;
  vendorDocumentId: number;
  onOpen: () => void;
  clauses: BidderComparisonCriteria[];
}

/** A card's Technical tab: the AI's and the officer's mark for each criterion. */
const CardMarks = ({ tenderDocumentId, vendorDocumentId, onOpen, clauses }: Props) => {
  const { data, error } = useScoring(tenderDocumentId);
  const scheme = data?.scheme;
  const usesMarks = !scheme?.method || methods[scheme.method].usesMarks;
  const criteria = usesMarks ? (scheme?.criteria ?? []) : [];
  const markingStarted = data?.stage === "TECHNICAL" || data?.stage === "PRICE";
  const bidder = markingStarted
    ? data.bidders.find((b) => b.vendorDocumentId === vendorDocumentId)
    : undefined;

  const clauseMarks = clauses.filter((clause) => typeof clause.maxMarks === "number");
  if ((!criteria.length || !markingStarted) && clauseMarks.length) {
    return (
      <table className={styles.marksTable}>
        <thead><tr><th scope="col">Criterion</th><th scope="col">AI</th><th scope="col">Officer</th><th scope="col">Total</th></tr></thead>
        <tbody>{clauseMarks.map((clause, index) => (
          <tr key={clause.technicalCriteriaId ?? index}>
            <th scope="row"><button type="button" onClick={onOpen}>{clause.clauseNo} {clause.title}</button></th>
            <td>{clause.awardedMarks ?? "–"}</td>
            <td>{clause.officerMarks ?? "–"}</td>
            <td><strong>{clause.officerMarks ?? clause.awardedMarks ?? 0}</strong>/{clause.maxMarks}</td>
          </tr>
        ))}</tbody>
      </table>
    );
  }

  if (!criteria.length) {
    return (
      <div className={styles.emptyCriteria}>
        <p>{error || (data ? "No technical criteria available." : "Loading technical criteria…")}</p>
        <AppButton
          className="p-button-text p-button-sm"
          label="Open bid submission"
          onClick={onOpen}
        />
      </div>
    );
  }

  return (
    <table className={styles.marksTable}>
      <thead>
        <tr>
          <th scope="col">Criterion</th>
          <th scope="col">AI</th>
          <th scope="col">Officer</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {criteria.map((c) => {
          const mark = bidder?.marks.find((m) => m.key === c.key);
          const overridden =
            mark?.officerMarks != null && mark.officerMarks !== mark.aiMarks;

          return (
            <tr key={c.key}>
              <th scope="row">
                <button type="button" onClick={onOpen} title={`Open the evidence for ${c.title}`}>
                  {c.code} {c.title}
                </button>
              </th>
              <td>{mark?.aiMarks ?? "–"}</td>
              <td>
                {mark?.officerMarks ?? "–"}
                {overridden && (
                  <i className="pi pi-user-edit" title="Overridden" aria-label="Overridden" />
                )}
              </td>
              <td>
                <strong>{mark?.marks ?? "–"}</strong>/{c.maxMarks}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default CardMarks;

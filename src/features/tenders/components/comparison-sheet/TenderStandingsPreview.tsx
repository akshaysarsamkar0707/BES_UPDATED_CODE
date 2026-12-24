import styles from "../scorecard/Marking.module.scss";
import { formatPrice, type SchemeState, type Standing, type Standings } from "./standings";

interface Props {
  standings: Standings;
  schemeState: SchemeState | null;
}

const tone = (row: Standing) =>
  row.gate === "Failed PQ" || row.gate === "Below gate" ? "negative"
    : row.gate === "Qualified" ? "ranked" : "pending";

const figure = (value: number | null) => (value === null ? "—" : String(Math.round(value * 100) / 100));

// Standings from the tender's evaluation scheme: prices open only for bidders above the technical gate.
const TenderStandingsPreview = ({ standings, schemeState }: Props) => {
  const scheme = schemeState?.scheme;
  const { method, threshold, total, technicalWeight, financialWeight, rows } = standings;
  const isQcbs = method === "QCBS";
  const anyPrice = rows.some((row) => row.price !== null);

  return (
    <section className={`${styles.panel} ${styles.strip}`} aria-label="Bidder standings">
      {isQcbs && (
        <div className={styles.formulaBar} aria-label="QCBS calculation">
          <div><span>Tender formula</span><strong>{scheme?.final_score_formula || "Refer to the tender formula"}</strong></div>
          <div><span>Financial score</span><strong>C = 100 × lowest qualified price ÷ bidder’s price</strong></div>
          <div><span>Final score</span><strong>F = {technicalWeight ?? "—"}% × T + {financialWeight ?? "—"}% × C</strong></div>
          <div><span>Price compared</span><strong>Quoted price including tax</strong></div>
        </div>
      )}
      <div className={styles.rankingCard}>
        <header className={styles.rankingHeader}>
          <div className={styles.rankingHeading}>
            <h2>Bidder Standings</h2>
            {scheme?.selection_method && <span className={styles.tag}>{scheme.selection_method}</span>}
          </div>
          <div className={styles.rankingDetails}>
            {threshold !== null && <span>Technical threshold <strong>{threshold}{total !== null ? ` / ${total}` : ""}</strong></span>}
            <span className={styles.priceNotice}>
              <i className={`pi ${anyPrice ? "pi-lock-open" : "pi-lock"}`} aria-hidden="true" />
              {anyPrice ? "Prices opened for bidders above the threshold" : "Prices remain sealed"}
            </span>
          </div>
        </header>
        <div className={styles.standingsScroll} role="region" aria-label="Bidder standings" tabIndex={0}>
          <table className={styles.standings}>
            <thead><tr><th scope="col">Rank</th><th scope="col">Bidder</th><th scope="col">{isQcbs ? "T" : "Technical"}</th><th scope="col">Price incl. tax</th>{isQcbs && <><th scope="col">C</th><th scope="col">F</th></>}<th scope="col">Result</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.id} className={row.rank === 1 ? styles.first : row.gate === "Qualified" ? styles.metGateRow : undefined}>
                <td><span className={styles.position}>{row.rank === null ? "—" : row.rankLabel}</span></td>
                <th scope="row">{row.name}</th>
                <td><span className={styles.technicalFigure}><span><strong>{row.marks ?? "—"}</strong>{row.hasClauses ? ` / ${row.outOf}` : ""}</span></span></td>
                <td>
                  {row.price !== null ? (
                    <span className={styles.technicalFigure}>
                      <strong>{formatPrice(row.price, row.currency)}</strong>
                      {row.amountsMatch === false && (
                        <span className={styles.incompleteMarks} title="The amount in figures and the amount in words differ. Check the financial bid.">
                          Check amount
                        </span>
                      )}
                    </span>
                  ) : row.gate === "Qualified" ? (
                    <span className={styles.incompleteMarks}>Not found</span>
                  ) : (
                    <span className={styles.sealedPrice}>Sealed</span>
                  )}
                </td>
                {isQcbs && <><td>{figure(row.priceScore)}</td><td>{figure(row.finalScore)}</td></>}
                <td>
                  <span className={styles.rankingResult} data-tone={tone(row)}>
                    {row.gate === "Below gate" ? `Below gate ${threshold}` : row.result}
                  </span>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      {(!schemeState || schemeState.error || !scheme) && <p className={styles.note}>
        {!schemeState ? "Loading tender evaluation details…" : schemeState.error ?? "The tender extraction does not specify an evaluation scheme. Review the tender before ranking."}
      </p>}
    </section>
  );
};

export default TenderStandingsPreview;

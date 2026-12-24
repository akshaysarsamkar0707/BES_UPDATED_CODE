import type { BidFigures } from "./useBidScores";
import styles from "./BidScore.module.scss";

interface Props {
  figures: BidFigures | null;
  // For places that already show the clause figures.
  marksOnly?: boolean;
}

/** A bid's scores: technical marks first, then clauses met, then where it stands. */
const BidScore = ({ figures, marksOnly = false }: Props) => {
  if (!figures) return null;

  const { technical, compliance, standing, composite, schemeLocked } = figures;

  return (
    <div className={styles.score}>
      <dl>
        {(technical || !schemeLocked) && (
          <div>
            <dt>Technical marks</dt>
            <dd>
              {technical && technical.marks !== null ? (
                <>
                  <strong>{technical.marks}</strong>
                  <span> / {technical.outOf}</span>
                </>
              ) : (
                <em>Not marked yet</em>
              )}
              {technical?.marks != null && !technical.complete && (
                <small className={styles.pending}>Incomplete</small>
              )}
              {technical?.passed != null && (
                <small className={technical.passed ? styles.pass : styles.fail}>
                  {technical.passed ? "Reaches" : "Below"} minimum {technical.minimum}
                </small>
              )}
            </dd>
          </div>
        )}
        {!marksOnly && <div>
          <dt>Clauses met</dt>
          <dd>
            {compliance ? (
              <>
                <strong>{compliance.met}</strong>
                <span> / {compliance.total}</span>
                {compliance.percent !== null && <small>{compliance.percent}% score</small>}
              </>
            ) : (
              <em>Not assessed</em>
            )}
          </dd>
        </div>}
        {standing && (
          <div>
            <dt>Standing</dt>
            <dd>
              <strong>{standing}</strong>
              {composite !== null && <small>Composite {composite}</small>}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
};

export default BidScore;

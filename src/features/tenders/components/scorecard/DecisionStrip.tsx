import { useState, type ReactNode } from "react";

import {
  bidderLabel,
  methods,
  rupees,
  standingOf,
  technicalTotal,
  type MarkedBidder,
  type PriceReading,
  type Scoring,
} from "./scoringTypes";
import { useScoring } from "./useScoring";
import { useBidScoringStore, type FinancialExtraction } from "../../services/bidders/bidScoringStore";
import styles from "./Marking.module.scss";

const pickReason = (data: Scoring, pick: MarkedBidder) => {
  switch (data.scheme?.method) {
    case "QCBS":
      return `Highest combined score, ${pick.composite}.`;
    case "LCBS":
      return `Lowest price among bidders at or above ${data.scheme.minimumMarks ?? "the gate"}.`;
    case "QBS":
    case "FBS":
      return `Highest technical score, ${pick.technical}.`;
    default:
      return "Lowest price among qualified bidders.";
  }
};

const result = (data: Scoring, bidder: MarkedBidder) => {
  const standing = standingOf(data.scheme, bidder);
  const gated = data.scheme?.method === "LCBS" || data.scheme?.method === "QCBS";
  if (standing && gated) {
    if (bidder.vendorDocumentId === data.decision?.aiPick) return { label: "AI pick", tone: "ranked" };
    if (bidder.position === 1) return { label: "Tied for first", tone: "pending" };
    return { label: "Qualified", tone: "qualified" };
  }
  if (standing) return { label: standing, tone: "ranked" };
  if (gated && bidder.passed === false) return { label: data.scheme?.minimumMarks == null ? "Below gate" : `Below gate ${data.scheme.minimumMarks}`, tone: "negative" };
  if (bidder.decision === "DISQUALIFY") return { label: "Disqualified", tone: "negative" };
  if (bidder.passed === false) return { label: "Below threshold", tone: "negative" };
  if (bidder.reviewEligibility === "COMMERCIAL_FAILED") return { label: "Commercial criterion failed", tone: "negative" };
  if (bidder.reviewEligibility === "COMMERCIAL_PENDING") return { label: "Commercial review pending", tone: "pending" };
  if (bidder.reviewEligibility === "REVIEW_PENDING") return { label: "Criteria review pending", tone: "pending" };
  if (bidder.reviewEligibility === "DISQUALIFIED") return { label: "Disqualified", tone: "negative" };
  if (!bidder.decision && !bidder.reviewEligibility) return { label: "Decision pending", tone: "pending" };
  if (gated && bidder.complete && bidder.passed === true && bidder.position == null) {
    return { label: "Technical gate met · ranking pending", tone: "ranked" };
  }
  if (bidder.priceAllowed && bidder.price === null) {
    return { label: "Awaiting price", tone: "pending" };
  }
  const rankingClosed = data.closed || data.decision?.finalisedDate;
  return { label: rankingClosed ? "Unranked" : "Ranking pending", tone: "pending" };
};

interface PriceProps {
  scoring: ReturnType<typeof useScoring>;
  tenderDocumentId: string;
  bidder: MarkedBidder;
}

const PriceEntry = ({ scoring, tenderDocumentId, bidder }: PriceProps) => {
  const readPrice = useBidScoringStore((state) => state.readPrice);
  const getExtraction = useBidScoringStore((state) => state.financialExtraction);
  const [value, setValue] = useState(bidder.price === null ? "" : String(bidder.price));
  const [reading, setReading] = useState<PriceReading | null>(null);
  const [extraction, setExtraction] = useState<FinancialExtraction | null>(null);
  const [extractionChecked, setExtractionChecked] = useState(false);
  const amount = Number(value);
  const changed = value.trim() !== "" && amount !== bidder.price;

  return (
    <form
      className={styles.price}
      onSubmit={async (event) => {
        event.preventDefault();
        if (amount > 0) {
          await scoring.act("/price", "PUT", {
            vendorDocumentId: bidder.vendorDocumentId,
            price: amount,
          });
        }
      }}
    >
      <input
        aria-label={`Price quoted by ${bidderLabel(bidder)}, in rupees including GST`}
        type="number"
        min="0"
        step="any"
        placeholder="Total in ₹, with GST"
        value={value}
        disabled={scoring.frozen}
        onChange={(event) => setValue(event.target.value)}
      />
      {changed && (
        <button type="submit" disabled={scoring.frozen || !(amount > 0)}>
          Save price
        </button>
      )}
      <button type="button" disabled={scoring.frozen} onClick={async () => {
        try {
          setExtraction(await getExtraction(tenderDocumentId, bidder.vendorDocumentId, scoring.token));
          setExtractionChecked(true);
        } catch {
          setExtractionChecked(false);
        }
      }}>Review extracted price</button>
      {extractionChecked && !extraction && <span className={styles.note}>No extracted financial bid is available.</span>}
      {extraction && <div className={styles.note}>
        <div>Extracted price: {extraction.financialPrice == null ? "Not found" : `${extraction.currency ?? ""} ${extraction.financialPrice.toLocaleString("en-IN")}`}</div>
        <div>Figures and words: {extraction.amountsMatch === true ? "reported as matching" : extraction.amountsMatch === false ? "do not match — verify" : "not verified"}</div>
        {extraction.page && <div>Page {extraction.page}</div>}
        {extraction.quote && <div style={{ whiteSpace: "pre-wrap" }}>{extraction.quote}</div>}
        {extraction.note && <div>{extraction.note}</div>}
        {extraction.extractedDocumentPath && <div>Evidence: {extraction.extractedDocumentPath}</div>}
        {extraction.financialPrice != null && <button type="button" onClick={() => setValue(String(extraction.financialPrice))}>Use extracted price</button>}
        <div>Verify the amount and save it to use it for ranking.</div>
      </div>}
      <label className={styles.fileButton}>
        Read from financial bid
        <input
          type="file"
          accept="application/pdf"
          disabled={scoring.frozen}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const read = await readPrice(
              tenderDocumentId,
              bidder.vendorDocumentId,
              file,
              scoring.token
            );
            setReading(read);
            if (read?.amount != null) setValue(String(read.amount));
          }}
        />
      </label>
      {!changed && bidder.price !== null && (
        <span className={styles.note}>
          {rupees(bidder.price)}, entered by {bidder.priceEnteredBy}
        </span>
      )}
      {reading && (
        <span className={reading.amount === null ? styles.check : styles.note}>
          {reading.amount === null
            ? "No total was found in that file."
            : `Check before saving. In figures ${
                reading.figures === null ? "not stated" : rupees(reading.figures)
              }, in words ${reading.words === null ? "not stated" : rupees(reading.words)}${
                reading.page ? `, page ${reading.page}` : ""
              }.`}{" "}
          {reading.note}
        </span>
      )}
    </form>
  );
};

interface Props {
  tenderDocumentId: string;
  fallback?: ReactNode;
  // Closes the tender once the decision has been made final.
  onFinalised: () => Promise<void>;
}

/** Above the comparison cards: ranking by the tender's method, and the officer's decision. */
const DecisionStrip = ({ tenderDocumentId, onFinalised, fallback }: Props) => {
  const scoring = useScoring(tenderDocumentId);
  const { data, error, frozen, running, act } = scoring;
  const [choice, setChoice] = useState<number | null>(null);
  // Null until typed, so a recorded reason shows with the recorded choice.
  const [typed, setTyped] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<"finalise" | "reopen" | null>(null);

  const alert = error && (
    <p className={styles.alert} role="alert">
      {error}
    </p>
  );

  if (!data) return <>{alert}{fallback}</>;

  const { scheme, stage, decision, bidders, job } = data;

  if (!scheme?.method || stage === "NONE" || stage === "DRAFT") {
    if (fallback) return <>{alert}{fallback}</>;
    return (
      <div className={styles.panel}>
        {alert}
        <p className={styles.muted}>
          No ranking available yet.
        </p>
      </div>
    );
  }

  const method = methods[scheme.method];
  const priced = stage === "PRICE";
  const total = technicalTotal(scheme);
  const combined = scheme.method === "QCBS";
  const gated = scheme.method === "LCBS" || combined;
  const named = (id: number | null) => {
    const bidder = bidders.find((b) => b.vendorDocumentId === id);
    return bidder ? bidderLabel(bidder) : "none";
  };
  const finalised = Boolean(decision?.finalisedDate);
  const pick = bidders.find((b) => b.vendorDocumentId === decision?.aiPick);
  const selected = choice ?? decision?.officerPick ?? decision?.aiPick ?? null;
  const overriding = selected !== null && selected !== decision?.aiPick;
  const recorded = decision?.officerPick != null && selected === decision.officerPick;
  const reason = typed ?? (recorded ? (decision?.reason ?? "") : "");
  const unchanged = recorded && reason === (decision?.reason ?? "");

  return (
    <section className={`${styles.panel} ${styles.strip}`} aria-label="Ranking and decision">
      {alert}
      {running && (
        <p className={styles.progress} role="status">
          <i className="pi pi-spin pi-spinner" aria-hidden="true" /> {job.message ?? "Working"}
        </p>
      )}
      {combined && (
        <div className={styles.formulaBar} aria-label="QCBS calculation">
          <div><span>Technical score</span><strong>{scheme.relativeTechnical ? "Tu = T ÷ highest T × 100" : "Tu = T, used as scored"}</strong></div>
          <div><span>Financial score</span><strong>C = 100 × lowest qualified price ÷ bidder’s price</strong></div>
          <div><span>Final score</span><strong>F = {scheme.technicalWeight ?? "—"}% × Tu + {scheme.financialWeight ?? "—"}% × C</strong></div>
          <div><span>Price compared</span><strong>Quoted price including tax</strong></div>
        </div>
      )}
      <div className={combined && priced && decision ? styles.qcbsLayout : undefined}>
      <div>
      <div className={styles.rankingCard}>
        <header className={styles.rankingHeader}>
          <div className={styles.rankingHeading}>
            <h2>Bidder Standings</h2>
            <span className={styles.tag}>{scheme.method}</span>
          </div>
          <div className={styles.rankingDetails}>
            {method.usesMarks && scheme.minimumMarks != null && (
              <span>Technical threshold <strong>{scheme.minimumMarks} / {total}</strong></span>
            )}
            {combined && scheme.technicalWeight != null && (
              <span>Technical / price weights <strong>{scheme.technicalWeight} / {scheme.financialWeight}</strong></span>
            )}
            {method.usesPrice && !priced && (
              <span className={styles.priceNotice}>
                <i className="pi pi-lock" aria-hidden="true" />
                Prices open after technical results
              </span>
            )}
          </div>
        </header>
        <div className={styles.standingsScroll} role="region" aria-label="Bidder standings" tabIndex={0}>
          <table className={styles.standings} aria-label="Bidder rankings">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Bidder</th>
                {method.usesMarks && <th scope="col">{combined ? "T" : gated ? "Technical" : "Technical marks"}</th>}
                {method.usesPrice && <th scope="col">{gated ? "Price incl. tax" : "Price"}</th>}
                {combined && <><th scope="col">C</th><th scope="col">F</th></>}
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {bidders.map((b) => {
                const bidderResult = result(data, b);
                return (
                  <tr key={b.vendorDocumentId} className={(gated ? b.vendorDocumentId === decision?.aiPick : b.position === 1)
                    ? styles.first
                    : gated && b.position == null && b.complete && b.passed === true && b.decision !== "DISQUALIFY" && b.reviewEligibility !== "COMMERCIAL_FAILED" && b.reviewEligibility !== "DISQUALIFIED"
                      ? styles.metGateRow : undefined}>
                    <td>
                      <span className={styles.position} title={b.position == null ? "Rank pending" : undefined}>
                        {standingOf(scheme, b) ?? "—"}
                      </span>
                    </td>
                    <th scope="row">{bidderLabel(b)}</th>
                    {method.usesMarks && (
                      <td>
                        <div className={styles.technicalFigure}>
                          <span><strong>{b.technical ?? "—"}</strong> / {total}</span>{" "}
                          {!b.complete && (
                            <span className={styles.incompleteMarks}>
                              {b.technical == null ? "Not marked" : "Incomplete"}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {method.usesPrice && (
                      <td>
                        {!priced ? (
                          <span className={styles.sealedPrice}>Sealed</span>
                        ) : !b.priceAllowed ? (
                          <>
                            <span className={styles.sealedPrice}>Sealed</span>
                            <span className={styles.note}>{b.priceNote}</span>
                          </>
                        ) : finalised || data.closed ? (
                          b.price === null ? (
                            "–"
                          ) : (
                            rupees(b.price)
                          )
                        ) : (
                          <PriceEntry
                            key={`${b.vendorDocumentId}-${b.price}`}
                            scoring={scoring}
                            tenderDocumentId={tenderDocumentId}
                            bidder={b}
                          />
                        )}
                      </td>
                    )}
                    {combined && (
                      <><td>{b.priceScore == null ? "–" : b.priceScore.toFixed(2)}</td>
                        <td><strong>{b.composite == null ? "–" : b.composite.toFixed(2)}</strong></td></>
                    )}
                    <td>
                      <span className={styles.rankingResult} data-tone={bidderResult.tone}>
                        {bidderResult.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {stage === "TECHNICAL" && (scheme.method === "LCBS" || scheme.method === "QCBS") && (
        <div className={styles.inline}>
          {data.progress.blockers.map((blocker) => <p className={styles.check} key={blocker}>{blocker}</p>)}
          <button type="button" className={styles.primary} disabled={frozen || data.progress.blockers.length > 0}
            onClick={() => void act("/technical/close")}>
            Confirm technical results and open eligible prices
          </button>
        </div>
      )}
      </div>

      {priced && decision && (
        <div className={styles.decision}>
          <div>
            <span className={styles.cardLabel}>{gated ? "AI recommendation" : "AI decision"}</span>
            <p className={styles.methodName}>{pick ? gated ? `Recommend ${bidderLabel(pick)}` : bidderLabel(pick) : gated ? "No single recommendation" : "No single pick"}</p>
            {pick && <p>{pickReason(data, pick)}</p>}
            {decision.warnings.map((warning) => (
              <p key={warning} className={styles.check}>
                {warning}
              </p>
            ))}
          </div>

          <div>
            <span className={styles.cardLabel}>Officer decision</span>
            {finalised ? (
              <>
                <p className={styles.methodName}>{named(decision.officerPick)}</p>
                <p>
                  AI: {named(decision.aiPick)}. Officer: {named(decision.officerPick)}
                  {decision.officerPick !== decision.aiPick && " (overridden)"}.
                </p>
                {decision.reason && <p>Reason: {decision.reason}</p>}
                <p className={styles.note}>
                  Finalised by {decision.finalisedBy} on{" "}
                  {new Date(decision.finalisedDate ?? "").toLocaleString("en-IN")}
                </p>
              </>
            ) : (
              <>
                <div className={styles.inline}>
                  <select
                    aria-label="Selected bidder"
                    value={selected ?? ""}
                    disabled={frozen}
                    onChange={(event) => {
                      setChoice(event.target.value ? Number(event.target.value) : null);
                      setTyped(null);
                      setConfirming(null);
                    }}
                  >
                    <option value="">Choose a bidder…</option>
                    {bidders
                      .filter((b) => scheme.method === "LCBS" || scheme.method === "QCBS" ? b.position === 1 : b.position !== null)
                      .map((b) => (
                        <option key={b.vendorDocumentId} value={b.vendorDocumentId}>
                          {standingOf(scheme, b)} {bidderLabel(b)}
                        </option>
                      ))}
                  </select>
                  {overriding && (
                    <input
                      aria-label="Reason for choosing this bidder"
                      placeholder="Reason (required)"
                      value={reason}
                      disabled={frozen}
                      onChange={(event) => setTyped(event.target.value)}
                    />
                  )}
                  <button
                    type="button"
                    disabled={
                      frozen ||
                      selected === null ||
                      unchanged ||
                      (overriding && !reason.trim())
                    }
                    onClick={async () => {
                      const saved = await act("/decision", "PUT", {
                        vendorDocumentId: selected,
                        reason: overriding ? reason : "",
                      });
                      if (saved) {
                        setChoice(null);
                        setTyped(null);
                      }
                    }}
                  >
                    {unchanged ? "Recorded" : overriding ? "Save decision" : "Accept"}
                  </button>
                </div>
                {decision.officerPick !== null && (
                  <p>
                    AI: {named(decision.aiPick)}. Officer: {named(decision.officerPick)}
                    {decision.officerPick !== decision.aiPick && " (overridden)"}.
                  </p>
                )}
                <div className={styles.inline}>
                  {confirming === "finalise" ? (
                    <>
                      <span className={styles.note}>
                        Locks the evaluation and closes the tender. This cannot be undone.
                      </span>
                      <button
                        type="button"
                        className={styles.primary}
                        disabled={frozen}
                        onClick={async () => {
                          if (await act("/finalise")) {
                            setConfirming(null);
                            await onFinalised();
                          }
                        }}
                      >
                        Finalise and close tender
                      </button>
                      <button type="button" onClick={() => setConfirming(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.primary}
                      disabled={frozen || decision.officerPick === null || !unchanged}
                      onClick={() => setConfirming("finalise")}
                    >
                      Finalise decision
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      </div>

      {data.summary && (
        <div className={styles.summary}>
          <h3>Side by side, in words</h3>
          <p>{data.summary}</p>
        </div>
      )}

      {priced && !finalised && (
        <div className={styles.inline}>
          {confirming === "reopen" ? (
            <>
              <span className={styles.note}>Entered prices will be discarded.</span>
              <button
                type="button"
                disabled={frozen}
                onClick={async () => {
                  if (await act("/technical/reopen")) setConfirming(null);
                }}
              >
                Reopen marking
              </button>
              <button type="button" onClick={() => setConfirming(null)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" disabled={frozen} onClick={() => setConfirming("reopen")}>
              Reopen technical marking
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export default DecisionStrip;

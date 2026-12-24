import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "@/assets/fonts/primeicons/primeicons.css";

import { useTokenStore } from '@/store/tokenStore';
import { useBidderScorecardStore } from "../../services/bidders/bidderScorecardStore";
import TenderTopInfo from "../../components/tender-analysis/tender-top-info/TenderTopInfo";
import {
  type AssessedClause,
  type BidderScore,
  type ClauseRow,
  type ScorecardBidder,
  type Section,
  type Tally,
  type Verdict,
  clauseRows,
  bidderName,
  isStillProcessing,
  rankBidders,
  sectionLabels,
  standingLabels,
  toCsv,
  verdictLabels,
} from "../../components/scorecard/scoring";
import BidScore from "../../components/scorecard/BidScore";
import { useBidScores } from "../../components/scorecard/useBidScores";
import styles from "./Scorecard.module.scss";
import { scorecardReviewPath } from '../../components/scorecard/scorecard.utils';

const sections: Section[] = ["PRE_QUALIFICATION", "COMMERCIAL"];
const emptyBidders: ScorecardBidder[] = [];

const verdictIcons: Record<Verdict, string> = {
  met: "pi pi-check-circle",
  partial: "pi pi-exclamation-circle",
  notMet: "pi pi-times-circle",
  unassessed: "pi pi-minus-circle",
};

// What each finding counts for in the compliance score.
const verdictPoints: Record<Verdict, string> = {
  met: "1",
  partial: "½",
  notMet: "0",
  unassessed: "",
};

const decisionLabel = (status: string | null) =>
  status === "QUALIFY"
    ? "Qualified"
    : status === "DISQUALIFY"
      ? "Disqualified"
      : "Decision pending";

// documentEvidence and documentsRequired are maps of document name to a note.
const documentNotes = (value: unknown): [string, string][] =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>).map(([name, note]) => [
        name,
        typeof note === "string" ? note : JSON.stringify(note),
      ])
    : [];

const VerdictMark = ({ verdict }: { verdict: Verdict }) => (
  <span className={`${styles.verdict} ${styles[verdict]}`}>
    <i className={verdictIcons[verdict]} aria-hidden="true" />
    {verdictLabels[verdict]}
    {verdictPoints[verdict] && <b title={`${verdictPoints[verdict]} points`}>{verdictPoints[verdict]}</b>}
  </span>
);

const Bar = ({ tally }: { tally: Tally }) => (
  <span
    className={styles.bar}
    role="img"
    aria-label={`${tally.met} met, ${tally.partial} partly met, ${tally.notMet} not met, ${tally.unassessed} not assessed`}
  >
    {(["met", "partial", "notMet", "unassessed"] as const).map(
      (verdict) =>
        tally[verdict] > 0 && (
          <span
            key={verdict}
            className={styles[verdict]}
            style={{ flexGrow: tally[verdict] }}
          />
        )
    )}
  </span>
);

const ClauseItem = ({
  clause,
  open,
  onToggle,
}: {
  clause: AssessedClause;
  open: boolean;
  onToggle: () => void;
}) => {
  const panelId = useId();
  const evidence = documentNotes(clause.documentEvidence);
  const required = documentNotes(clause.documentsRequired);

  return (
    <li className={styles.clause} data-clause={clause.key}>
      <button
        type="button"
        className={styles.clauseHead}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onToggle}
      >
        <span className={styles.clauseNo}>{clause.clauseNo || "–"}</span>
        <span className={styles.clauseTitle}>{clause.title || "Untitled clause"}</span>
        <VerdictMark verdict={clause.verdict} />
        <i className={`pi ${open ? "pi-chevron-up" : "pi-chevron-down"}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={panelId} className={styles.clauseBody}>
          <dl>
            {clause.requirement && (
              <>
                <dt>The tender asks</dt>
                <dd>{clause.requirement}</dd>
              </>
            )}
            <dt>AI finding{clause.aiResult ? `: ${clause.aiResult}` : ""}</dt>
            <dd>{clause.reason || "No explanation was recorded."}</dd>
            {clause.officerStatus && (
              <>
                <dt>Officer decision</dt>
                <dd>
                  {clause.officerStatus === "FLAG"
                    ? "Flagged"
                    : clause.officerStatus === "APPROVED"
                      ? "Approved"
                      : "Rejected"}
                  {clause.officerName ? ` by ${clause.officerName}` : ""}
                </dd>
              </>
            )}
          </dl>

          {(evidence.length > 0 || required.length > 0) && (
            <ul className={styles.evidence}>
              {(evidence.length ? evidence : required).map(([name, note]) => (
                <li key={name}>
                  <strong>
                    <i className="pi pi-file" aria-hidden="true" /> {name}
                  </strong>
                  {note && <span>{note}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
};

const DecisionMark = ({ status }: { status: string | null }) => (
  <span className={styles.decision} data-status={status}>
    <i
      className={`pi ${status === "QUALIFY" ? "pi-check-circle" : status === "DISQUALIFY" ? "pi-times-circle" : "pi-clock"}`}
      aria-hidden="true"
    />
    {decisionLabel(status)}
  </span>
);

const ScorecardContent = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenderDocumentId = searchParams.get("tenderDocumentId") ?? "";
  const token = useTokenStore((state) => state.accessToken);
  const { bidders, tenderDocumentId: loadedTenderId, loading, error, fetchScorecard } =
    useBidderScorecardStore();
  const tenderBidders = loadedTenderId === tenderDocumentId ? bidders : emptyBidders;

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const detailRef = useRef<HTMLElement>(null);
  const figuresFor = useBidScores(tenderDocumentId, token);

  const scores = useMemo(() => rankBidders(tenderBidders), [tenderBidders]);
  const rows = useMemo(() => clauseRows(scores), [scores]);
  const processing = tenderBidders.filter(isStillProcessing);
  const initialLoading = loading && loadedTenderId !== tenderDocumentId;
  const selected = scores.find((s) => s.bidder.vendorDocumentId === selectedId) ?? scores[0];

  const load = useCallback(() => {
    if (tenderDocumentId) fetchScorecard(tenderDocumentId, token);
  }, [fetchScorecard, tenderDocumentId, token]);

  // Keep checking while a bid is being processed or the server is unreachable.
  const needsRefresh = Boolean(tenderDocumentId && (processing.length > 0 || error));

  useEffect(() => {
    if (!needsRefresh) return;

    const timer = window.setInterval(load, 8000);

    return () => window.clearInterval(timer);
  }, [load, needsRefresh]);

  const visibleRows = onlyDifferences
    ? rows.filter((row) => row.cells.some((cell) => cell?.verdict !== "met"))
    : rows;

  const showClause = (entry: BidderScore, key: string) => {
    setSelectedId(entry.bidder.vendorDocumentId);
    setOpenKey(key);
    window.requestAnimationFrame(() => {
      const clauseButton = detailRef.current?.querySelector<HTMLButtonElement>(
        `[data-clause="${CSS.escape(key)}"] > button`
      );
      clauseButton?.focus({ preventScroll: true });
      clauseButton?.scrollIntoView({ block: "center" });
    });
  };

  const download = () => {
    // The byte-order mark makes Excel read the file as UTF-8.
    const blob = new Blob(["﻿", toCsv(scores, rows)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bidder-scorecard-tender-${tenderDocumentId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openReview = (entry: BidderScore) => {
    navigate(scorecardReviewPath(tenderDocumentId, entry.bidder.vendorDocumentId, entry.bidder.fileName));
  };

  const summary = [
    {
      label: "Bidders assessed",
      value: scores.filter((entry) => entry.score !== null).length,
      icon: "pi pi-users",
      tone: "blue",
    },
    {
      label: "Meet every clause",
      value: scores.filter((entry) => entry.standing === "meets").length,
      icon: "pi pi-check-circle",
      tone: "green",
    },
    {
      label: "Clause reviews pending",
      value: scores.reduce((total, entry) => total + entry.awaitingOfficer, 0),
      icon: "pi pi-flag",
      tone: "amber",
    },
  ];
  const selectedGaps = selected?.assessed.filter((c) => c.verdict !== "met") ?? [];
  const selectedMet = selected?.assessed.filter((c) => c.verdict === "met") ?? [];

  const renderClauses = (clauses: AssessedClause[]) => (
    <ul className={styles.clauses}>
      {clauses.map((clause) => (
        <ClauseItem
          key={clause.key}
          clause={clause}
          open={openKey === clause.key}
          onToggle={() => setOpenKey(openKey === clause.key ? null : clause.key)}
        />
      ))}
    </ul>
  );

  return (
    <div className={styles.page}>
      {tenderDocumentId && (
        <TenderTopInfo
          className={styles.tenderContext}
          compactOnNarrow
          onBiddersClick={() => navigate(`/bidder-main?tenderDocumentId=${encodeURIComponent(tenderDocumentId)}`)}
        />
      )}

      <header className={styles.header}>
        <div className={styles.pageTitle}>
          <span className={styles.titleIcon}><i className="pi pi-chart-bar" aria-hidden="true" /></span>
          <div>
            <h1>Bidder scorecard</h1>
            <p>Compare bidder compliance, technical marks and officer decisions.</p>
          </div>
        </div>
        {scores.length > 0 && (
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={() => window.print()}>
              <i className="pi pi-print" aria-hidden="true" /> Print
            </button>
            <button type="button" className={styles.button} onClick={download}>
              <i className="pi pi-download" aria-hidden="true" /> Download CSV
            </button>
          </div>
        )}
      </header>

      {error && tenderDocumentId && (
        <div className={`${styles.notice} ${styles.warning}`} role="alert">
          <i className="pi pi-exclamation-triangle" aria-hidden="true" />
          <div>
            <strong>Unable to load the scorecard</strong>
            <p>{error}{scores.length > 0 && " · Showing the last available results"}</p>
          </div>
          <button type="button" className={styles.button} onClick={load}>Retry</button>
        </div>
      )}

      {processing.length > 0 && (
        <div className={styles.notice} role="status">
          <i className="pi pi-clock" aria-hidden="true" />
          <div>
            <strong>{processing.length} {processing.length === 1 ? "bid" : "bids"} still processing</strong>
            <p>{processing.map(bidderName).join(", ")}</p>
          </div>
        </div>
      )}

      {!selected ? (
        !(error && tenderDocumentId) && (
          <div className={styles.emptyState} role="status">
            <i
              className={`pi ${initialLoading ? "pi-spinner pi-spin" : "pi-inbox"}`}
              aria-hidden="true"
            />
            <strong>
              {!tenderDocumentId
                ? "No tender selected"
                : initialLoading
                  ? "Loading the scorecard"
                  : "No assessed bidders yet"}
            </strong>
            {!tenderDocumentId && <p>Open a tender’s bidder list to view its scorecard.</p>}
            {tenderDocumentId && !initialLoading && processing.length > 0 && (
              <p>Results will appear as bids finish processing.</p>
            )}
          </div>
        )
      ) : (
        <>
          <dl className={styles.summary} aria-label="Scorecard overview">
            {summary.map(({ label, value, icon, tone }) => (
              <div key={label} className={styles.summaryCard}>
                <dt>
                  <span className={styles.summaryIcon} data-tone={tone}>
                    <i className={icon} aria-hidden="true" />
                  </span>
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <div className={styles.workspace}>
            <section aria-labelledby="standings-title" className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 id="standings-title">Bidder rankings</h2>
                {rows.length > 0 && (
                  <a className={styles.jumpLink} href="#scorecard-comparison">
                    Compare clauses <i className="pi pi-arrow-down" aria-hidden="true" />
                  </a>
                )}
              </div>
              <ol className={styles.standings} role="list">
                {scores.map((entry) => {
                  const figures = figuresFor(entry.bidder.vendorDocumentId);
                  const hasMarks = figures && (figures.technical || figures.standing || !figures.schemeLocked);

                  return (
                    <li key={entry.bidder.vendorDocumentId} data-selected={entry === selected}>
                      <button
                        type="button"
                        className={styles.bidderButton}
                        aria-pressed={entry === selected}
                        aria-controls="scorecard-bidder-details"
                        onClick={(event) => {
                          setSelectedId(entry.bidder.vendorDocumentId);
                          setOpenKey(null);

                          const details = detailRef.current;
                          if (
                            details &&
                            details.getBoundingClientRect().top > event.currentTarget.getBoundingClientRect().bottom
                          ) {
                            window.requestAnimationFrame(() => {
                              details.focus({ preventScroll: true });
                              details.scrollIntoView({ block: "start" });
                            });
                          }
                        }}
                      >
                        <span className={styles.bidderName}>
                          <strong>{entry.name}</strong>
                          <span className={styles[`standing_${entry.standing}`]}>
                            {standingLabels[entry.standing]}
                          </span>
                        </span>
                        <span className={styles.score}>
                          <strong>{entry.score ?? "–"}{entry.score !== null && <small>%</small>}</strong>
                          <span>Compliance</span>
                        </span>
                        <span className={styles.breakdown}>
                          <Bar tally={entry} />
                          <span aria-hidden="true">
                            {entry.met} met · {entry.partial} partly met · {entry.notMet} not met
                            {entry.unassessed > 0 && ` · ${entry.unassessed} not assessed`}
                          </span>
                        </span>
                      </button>
                      <div className={styles.bidderMeta}>
                        <DecisionMark status={entry.bidder.finalQualifyingStatus} />
                        {hasMarks && (
                          <div className={styles.rowMarks}>
                            <BidScore figures={figures} marksOnly />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <p className={styles.rule}>
                Assessed clauses count equally. Met earns 1 point, partly met earns ½, and not met
                earns 0. Officer approvals and rejections override AI findings.
              </p>
            </section>

            <section
              id="scorecard-bidder-details"
              ref={detailRef}
              aria-labelledby="detail-title"
              className={styles.panel}
              tabIndex={-1}
            >
              <div className={`${styles.panelHead} ${styles.detailHead}`}>
                <div>
                  <h2 id="detail-title">{selected.name}</h2>
                  <div className={styles.detailStatus}>
                    <DecisionMark status={selected.bidder.finalQualifyingStatus} />
                    <span>
                      {selected.awaitingOfficer > 0
                        ? `${selected.awaitingOfficer} ${selected.awaitingOfficer === 1 ? "clause awaits" : "clauses await"} officer review`
                        : "No pending clause reviews"}
                    </span>
                  </div>
                </div>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => openReview(selected)}>
                  Review bid <i className="pi pi-arrow-right" aria-hidden="true" />
                </button>
              </div>

              {selected.bidder.finalComment && (
                <p className={styles.officerComment}>
                  <strong>Officer’s comment</strong> {selected.bidder.finalComment}
                </p>
              )}

              <dl className={styles.sectionScores}>
                {sections.map((section) => {
                  const tally = selected.bySection[section];

                  return (
                    <div key={section}>
                      <dt>{sectionLabels[section]}</dt>
                      <dd>
                        {tally.total ? `${tally.met} of ${tally.total} met` : "No clauses"}
                      </dd>
                      <Bar tally={tally} />
                    </div>
                  );
                })}
                <div>
                  <dt>Documents accepted</dt>
                  <dd>
                    {selected.documentsAccepted} of {selected.bidder.documents.length}
                  </dd>
                </div>
              </dl>

              <div className={styles.clauseGroups}>
                <div>
                  <h3>Clauses not fully met <span>{selectedGaps.length}</span></h3>
                  {selectedGaps.length ? (
                    renderClauses(selectedGaps)
                  ) : (
                    <p className={styles.empty}>
                      {selected.total ? "This bidder meets every clause." : "No clauses were assessed."}
                    </p>
                  )}
                </div>
                {selectedMet.length > 0 && (
                  <div>
                    <h3>Clauses met <span>{selectedMet.length}</span></h3>
                    {renderClauses(selectedMet)}
                  </div>
                )}
              </div>
            </section>
          </div>

          {rows.length > 0 && (
            <section id="scorecard-comparison" aria-labelledby="matrix-title" className={styles.panel} tabIndex={-1}>
              <div className={styles.panelHead}>
                <div>
                  <h2 id="matrix-title">Clause comparison</h2>
                  <p>Select a result to see the bidder’s finding and evidence.</p>
                </div>
                <label className={styles.filter}>
                  <input
                    type="checkbox"
                    checked={onlyDifferences}
                    onChange={(event) => setOnlyDifferences(event.target.checked)}
                  />
                  Only clauses with gaps
                </label>
              </div>
              <div className={styles.matrixScroll} role="region" aria-label="Clause comparison table" tabIndex={0}>
                <table className={styles.matrix}>
                  <thead>
                    <tr>
                      <th scope="col">Clause</th>
                      {scores.map((entry) => (
                        <th scope="col" key={entry.bidder.vendorDocumentId} data-selected={entry === selected}>
                          <span className={styles.matrixBidder}>{entry.name}</span>
                          <div className={styles.rowMarks}>
                            <BidScore figures={figuresFor(entry.bidder.vendorDocumentId)} marksOnly />
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {sections.map((section) => {
                    const inSection = visibleRows.filter(
                      (row: ClauseRow) => row.section === section
                    );

                    return (
                      inSection.length > 0 && (
                        <tbody key={section}>
                          <tr className={styles.sectionRow}>
                            <th colSpan={scores.length + 1} scope="rowgroup">
                              {sectionLabels[section]}
                            </th>
                          </tr>
                          {inSection.map((row) => (
                            <tr key={row.key}>
                              <th scope="row">
                                {row.clauseNo && <span className={styles.clauseNo}>{row.clauseNo}</span>}
                                {row.title || "Untitled clause"}
                              </th>
                              {row.cells.map((cell, column) => (
                                <td key={scores[column].bidder.vendorDocumentId} data-selected={scores[column] === selected}>
                                  {cell ? (
                                    <button
                                      type="button"
                                      aria-label={`${verdictLabels[cell.verdict]}, ${scores[column].name}, ${row.clauseNo || row.title || "untitled clause"}`}
                                      onClick={() => showClause(scores[column], row.key)}
                                    >
                                      <VerdictMark verdict={cell.verdict} />
                                    </button>
                                  ) : (
                                    "–"
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      )
                    );
                  })}
                </table>
                {!visibleRows.length && (
                  <p className={styles.empty}>Every bidder meets every clause.</p>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

const Scorecard = () => {
  const [params] = useSearchParams();
  return <ScorecardContent key={params.get('tenderDocumentId') ?? ''} />;
};

export default Scorecard;

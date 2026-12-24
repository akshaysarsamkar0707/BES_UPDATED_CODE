import { useState } from "react";

import { ExpandableContent } from "../../shared/expandable-text/ExpandableText";
import {
  methods,
  technicalTotal,
  type Criterion,
  type Mark,
  type MarkedBidder,
} from "../../scorecard/scoringTypes";
import type { useScoring } from "../../scorecard/useScoring";
import list from "../criteria-classification-panel/CriteriaClassificationPanel.module.scss";
import CriteriaTabs, {
  type CriteriaViewTab,
} from "../criteria-classification-panel/CriteriaTabs";
import overview from "../compliance-overview-panel/ComplianceOverviewPanel.module.scss";
import styles from "./MarkingView.module.scss";

type Scoring = ReturnType<typeof useScoring>;

// A criterion not marked yet (judgement, committee or any other) shows 0 until the AI or
// the committee gives it a mark. The note under it still says what it is waiting for.
const outOf = (c: Criterion, mark?: Mark) => `${mark?.marks ?? 0} / ${c.maxMarks}`;

// One line saying why the mark stands where it does.
const note = (c: Criterion, mark?: Mark) => {
  if (!mark || mark.status === "PENDING") {
    return c.type === "committee" ? "Waiting for committee scores" : "Not marked yet";
  }
  if (c.type === "committee") {
    return mark.absent ? "Absent" : `${mark.members.length} member(s) scored`;
  }
  if (mark.stale) return "Need review: given under an earlier scheme";
  if (mark.status === "REVIEW") {
    const missing = mark.facts.filter((f) => f.include && f.proofMissing).length;
    if (missing) return `Need review: ${missing} proof missing`;
    if (mark.conflict) return "Need review: figures do not match";
    return "Need review";
  }
  if (mark.officerMarks !== null) return `Officer: ${mark.officerReason}`;
  return [mark.rule, mark.slab].filter(Boolean).join(", slab ");
};

interface ListProps {
  scoring: Scoring;
  bidderName: string;
  bidder: MarkedBidder | undefined;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onTabChange: (tab: CriteriaViewTab) => void;
}

/** Left side of Criteria Mapping, Technical: every criterion with this bidder's mark. */
export const MarkingList = ({
  scoring,
  bidderName,
  bidder,
  selectedKey,
  onSelect,
  onTabChange,
}: ListProps) => {
  const { data, error, running, frozen, act } = scoring;
  const scheme = data?.scheme;
  const markingStarted = data?.stage === "TECHNICAL" || data?.stage === "PRICE";
  const usesMarks = !scheme?.method || methods[scheme.method].usesMarks;
  const criteria = usesMarks ? (scheme?.criteria ?? []) : [];

  let message = "";
  if (!data && !error) message = "Loading technical criteria…";
  else if (scheme && !usesMarks) {
    message = `No technical marking in this tender (method: ${scheme.method} compliance).`;
  } else if (data && !criteria.length && !running) {
    message = "No technical criteria available.";
  }

  const total = scheme && criteria.length ? technicalTotal(scheme) : 0;
  const gate = scheme?.minimumMarks ?? null;
  const scored = markingStarted ? (bidder?.technical ?? null) : null;
  const passed = markingStarted ? (bidder?.passed ?? null) : null;
  const canEvaluate = criteria.length > 0 && data?.stage === "TECHNICAL";
  // Only a processed bid can be marked, and the AI has marked a criterion once it gave a confidence.
  // A run that failed left none, so the officer can start it again.
  const aiMarked = Boolean(bidder?.marks.some((m) => m.confidence != null));
  const unmarked = Boolean(bidder?.processed) && !aiMarked;
  // Marks given under a scheme that has since been unlocked and changed.
  const stale = bidder?.marks.some((m) => m.stale);

  return (
    <aside className={list.criteriaPanel} aria-label="Technical criteria">
      <header className={list.bidderHeader}>
        <div>
          <h2 title={bidderName}>{bidderName}</h2>
        </div>
      </header>

      <section className={list.classificationContent}>
        <h3>Criteria Classification</h3>
        <CriteriaTabs activeTab="marking" onTabChange={onTabChange} />

        <div className={list.criteriaList}>
          {message && <p className={list.criteriaState}>{message}</p>}
          {error && (
            <p className={styles.alert} role="alert">
              {error}
            </p>
          )}
          {bidder?.error && (
            <p className={styles.alert} role="alert">
              {bidder.error}
            </p>
          )}
          {running && (
            <p className={styles.alert} role="status">
              {data?.job.message ?? "Marking"}…
            </p>
          )}
          {canEvaluate && (unmarked || stale || bidder?.outdated) && !running && (
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              disabled={frozen || bidder?.decision === "DISQUALIFY"}
              onClick={() => act("/evaluate")}
            >
              {bidder?.outdated
                ? "Mark again: the bid has changed"
                : unmarked
                  ? "Mark the bids with AI"
                  : "Mark again with the new scheme"}
            </button>
          )}

          {criteria.map((c) => {
            const mark = markingStarted ? bidder?.marks.find((m) => m.key === c.key) : undefined;

            return (
              <button
                key={c.key}
                type="button"
                className={`${styles.row} ${styles[mark?.status ?? "PENDING"] ?? ""} ${
                  c.key === selectedKey ? styles.selected : ""
                }`}
                onClick={() => onSelect(c.key ?? "")}
              >
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.name}>
                  {c.code} {c.title}
                </span>
                <span className={styles.value}>{outOf(c, mark)}</span>
                <span className={styles.sub}>{note(c, mark)}</span>
              </button>
            );
          })}
        </div>

        {criteria.length > 0 && (
          <div className={styles.total}>
            <span>
              Technical score{" "}
              <strong>
                {scored ?? "–"} / {total}
              </strong>
            </span>
            <div className={styles.bar} aria-hidden="true">
              <i
                className={passed === false ? styles.short : ""}
                style={{ width: `${total ? ((scored ?? 0) / total) * 100 : 0}%` }}
              />
              {gate !== null && total > 0 && <b style={{ left: `${(gate / total) * 100}%` }} />}
            </div>
            <span>
              {gate !== null &&
                (passed === null
                  ? `Qualifies at ${gate}`
                  : passed
                    ? `Qualifies (gate ${gate})`
                    : `Below the gate of ${gate}`)}
              {markingStarted && Boolean(bidder?.toReview) &&
                `, ${bidder?.toReview} ${bidder?.toReview === 1 ? "criterion" : "criteria"} to review`}
            </span>
          </div>
        )}
      </section>
    </aside>
  );
};

interface FormProps {
  scoring: Scoring;
  bidder: MarkedBidder;
  criterion: Criterion;
  mark: Mark;
  editable: boolean;
}

// The officer's figure starts at the AI's; a different one needs a reason.
const OfficerForm = ({ scoring, bidder, criterion, mark, editable }: FormProps) => {
  const savedReason = mark.officerReason?.trim() ?? "";
  const [marks, setMarks] = useState(String(mark.officerMarks ?? mark.aiMarks ?? ""));
  const [reason, setReason] = useState(
    mark.officerMarks !== mark.aiMarks && (!mark.stale || savedReason !== "Accepted")
      ? savedReason
      : ""
  );

  const value = marks.trim() === "" ? null : Number(marks);
  const valid = value !== null && value >= 0 && value <= criterion.maxMarks;
  const isOverride = value !== mark.aiMarks;
  const overrideReason = isOverride ? reason.trim() : "";
  const recorded =
    value !== null &&
    value === mark.officerMarks &&
    !mark.stale &&
    (!isOverride || overrideReason === savedReason);
  const canSave = editable && valid && !recorded && (!isOverride || Boolean(overrideReason));

  const save = (next: number | null, why: string) =>
    scoring.act("/mark", "PUT", {
      vendorDocumentId: bidder.vendorDocumentId,
      key: criterion.key,
      marks: next,
      reason: why,
    });

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) save(value, overrideReason);
      }}
    >
      <label>
        Officer marks (out of {criterion.maxMarks})
        <input
          type="number"
          step="any"
          min={0}
          max={criterion.maxMarks}
          value={marks}
          disabled={!editable}
          onChange={(event) => setMarks(event.target.value)}
        />
      </label>
      {isOverride && (
        <label>
          Override reason (required if changed)
          <textarea
            rows={2}
            value={reason}
            disabled={!editable}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      )}
      {mark.officerName && (
        <p className={styles.muted}>
          Recorded by {mark.officerName}: {mark.officerMarks}
          {mark.officerReason ? ` (${mark.officerReason})` : ""}
        </p>
      )}
      <div className={styles.buttons}>
        <button
          type="submit"
          className={`${styles.button} ${styles.primary}`}
          disabled={!canSave}
        >
          {recorded ? "Recorded" : isOverride ? "Override" : `Accept ${value ?? ""}`}
        </button>
        {mark.officerMarks !== null && (
          <button
            type="button"
            className={styles.button}
            disabled={!editable}
            onClick={() => save(null, "")}
          >
            {mark.aiMarks === null ? "Clear officer mark" : "Go back to the AI mark"}
          </button>
        )}
      </div>
    </form>
  );
};

const CommitteeForm = ({ scoring, bidder, criterion, mark, editable }: FormProps) => {
  const split = criterion.heads.filter((h) => h.marks !== null);
  const [member, setMember] = useState("");
  const [given, setGiven] = useState<Record<string, string>>({});
  const [heads, setHeads] = useState(
    criterion.heads.length
      ? criterion.heads.map((h) => ({ label: h.label, marks: String(h.marks ?? "") }))
      : [{ label: "", marks: "" }]
  );

  const send = (name: string, values: Record<string, number> | null, absent: boolean) =>
    scoring.act("/committee", "PUT", {
      vendorDocumentId: bidder.vendorDocumentId,
      key: criterion.key,
      member: name,
      heads: values,
      absent,
    });

  if (!split.length || split.length !== criterion.heads.length) {
    const sum = heads.reduce((total, h) => total + Number(h.marks || 0), 0);

    return (
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          scoring.act("/heads", "PUT", {
            key: criterion.key,
            heads: heads.map((h) => ({ label: h.label, marks: Number(h.marks) })),
          });
        }}
      >
        <p className={styles.warn}>
          Split these {criterion.maxMarks} marks into heads.
        </p>
        {heads.map((head, index) => {
          const change = (next: Partial<{ label: string; marks: string }>) =>
            setHeads(heads.map((h, i) => (i === index ? { ...h, ...next } : h)));

          return (
            <div key={index} className={styles.buttons}>
              <input
                aria-label="Head"
                placeholder="Head"
                value={head.label}
                onChange={(event) => change({ label: event.target.value })}
              />
              <input
                aria-label="Marks"
                placeholder="Marks"
                type="number"
                step="any"
                value={head.marks}
                onChange={(event) => change({ marks: event.target.value })}
              />
            </div>
          );
        })}
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.button}
            onClick={() => setHeads([...heads, { label: "", marks: "" }])}
          >
            Add head
          </button>
          <button
            type="submit"
            className={`${styles.button} ${styles.primary}`}
            disabled={!editable || Math.abs(sum - criterion.maxMarks) > 0.001}
          >
            Save split
          </button>
        </div>
      </form>
    );
  }

  const complete = split.every((h) => (given[h.label] ?? "").trim() !== "");

  return (
    <>
      {mark.members.length > 0 && (
        <table className={styles.members}>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Total</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {mark.members.map((m) => (
              <tr key={m.member}>
                <th scope="row">{m.member}</th>
                <td>{m.total}</td>
                <td>
                  <button
                    type="button"
                    className={styles.link}
                    disabled={!editable}
                    onClick={() => send(m.member, null, false)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form
        className={styles.form}
        onSubmit={async (event) => {
          event.preventDefault();
          const values = Object.fromEntries(split.map((h) => [h.label, Number(given[h.label])]));
          if (await send(member, values, false)) {
            setMember("");
            setGiven({});
          }
        }}
      >
        <label>
          Committee member
          <input
            value={member}
            disabled={!editable}
            onChange={(event) => setMember(event.target.value)}
          />
        </label>
        {split.map((h) => (
          <label key={h.label}>
            {h.label} (out of {h.marks})
            <input
              type="number"
              step="any"
              min={0}
              max={h.marks ?? undefined}
              value={given[h.label] ?? ""}
              disabled={!editable}
              onChange={(event) => setGiven({ ...given, [h.label]: event.target.value })}
            />
          </label>
        ))}
        <div className={styles.buttons}>
          <button
            type="submit"
            className={`${styles.button} ${styles.primary}`}
            disabled={!editable || !member.trim() || !complete}
          >
            Add member's marks
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={!editable}
            onClick={() => send("", null, !mark.absent)}
          >
            {mark.absent ? "Bidder did attend" : "Bidder was absent"}
          </button>
        </div>
      </form>
    </>
  );
};

interface PanelProps {
  scoring: Scoring;
  bidder: MarkedBidder | undefined;
  selectedKey: string | null;
  onShowPage: (page: number) => void;
}

/** Right side of Criteria Mapping, Technical: how the mark was reached, and the officer's say. */
export const MarkingPanel = ({ scoring, bidder, selectedKey, onShowPage }: PanelProps) => {
  const criterion = scoring.data?.scheme?.criteria.find((c) => c.key === selectedKey);
  const stage = scoring.data?.stage;
  const mark =
    stage === "TECHNICAL" || stage === "PRICE"
      ? bidder?.marks.find((m) => m.key === selectedKey)
      : undefined;
  const editable = stage === "TECHNICAL" && !scoring.frozen;
  const committee = criterion?.type === "committee";
  const errorMessage = scoring.error && (
    <p className={styles.alert} role="alert">
      {scoring.error}
    </p>
  );

  return (
    <aside className={overview.overviewPanel} aria-label="Marking">
      <header className={overview.panelHeader}>
        <h2>Marking</h2>
      </header>

      <div className={overview.panelBody}>
        {!criterion && <p className={overview.panelState}>No criterion selected</p>}
        {criterion && (
          <div className={styles.panel}>
            <div>
              <h3>
                {criterion.code} {criterion.title}
              </h3>
              {mark?.marks != null && (
                <p className={styles.awardedMarks}>
                  Awarded marks <strong>{outOf(criterion, mark)}</strong>
                </p>
              )}
              <ExpandableContent key={criterion.key}>
                <p className={styles.muted}>{criterion.requirement}</p>
                {criterion.proof && <p className={styles.muted}>Proof: {criterion.proof}</p>}
              </ExpandableContent>
            </div>
          </div>
        )}

        {criterion && bidder && mark && (
          <div className={styles.panel}>
            {!committee && (
              <>
                <h4>Facts found</h4>
                {mark.facts.length === 0 ? (
                  <p className={styles.muted}>
                    {mark.status === "PENDING" ? "Not marked yet." : "Nothing relevant found."}
                  </p>
                ) : (
                  <ul className={styles.facts}>
                    {mark.facts.map((fact, index) => (
                      <li key={index} className={fact.include ? "" : styles.excluded}>
                        <span>
                          <strong>{fact.label}</strong>
                          <b>
                            {fact.value}
                            {fact.value !== null && criterion.unit ? ` ${criterion.unit}` : ""}
                            {fact.year ? ` (${fact.year})` : ""}
                          </b>
                        </span>
                        {fact.member && <span className={styles.muted}>{fact.member}</span>}
                        {fact.quote && <q>{fact.quote}</q>}
                        {!fact.include && (
                          <span className={styles.bad}>Not counted: {fact.excludeReason}</span>
                        )}
                        {fact.include && fact.proofMissing && (
                          <span className={styles.warn}>Required proof not found</span>
                        )}
                        {fact.page === null ? (
                          <span className={styles.warn}>Quoted words not found in the bid</span>
                        ) : (
                          <button
                            type="button"
                            className={styles.page}
                            onClick={() => onShowPage(fact.page ?? 1)}
                          >
                            Show page {fact.page}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            <dl className={styles.figures}>
              {mark.rule && (
                <>
                  <dt>Rule</dt>
                  <dd>{mark.rule}</dd>
                </>
              )}
              {mark.slab && (
                <>
                  <dt>Slab</dt>
                  <dd>{mark.slab}</dd>
                </>
              )}
              {!committee && mark.aiMarks !== null && (
                <>
                  <dt>AI marks</dt>
                  <dd>
                    {mark.aiMarks} / {criterion.maxMarks}
                    {mark.confidence !== null && `, ${mark.confidence}% confidence`}
                  </dd>
                </>
              )}
              {committee && mark.marks !== null && (
                <>
                  <dt>Average</dt>
                  <dd>
                    {mark.marks} / {criterion.maxMarks}
                  </dd>
                </>
              )}
              {mark.aiReason && (
                <>
                  <dt>Reason</dt>
                  <dd>
                    <ExpandableContent key={`${bidder.vendorDocumentId}-${criterion.key}`}>
                      {mark.aiReason}
                    </ExpandableContent>
                  </dd>
                </>
              )}
            </dl>

            {committee && (
              <CommitteeForm
                key={`${bidder.vendorDocumentId}-${criterion.key}-${criterion.heads.length}`}
                scoring={scoring}
                bidder={bidder}
                criterion={criterion}
                mark={mark}
                editable={editable}
              />
            )}
            {committee && errorMessage}
          </div>
        )}
      </div>

      {criterion && bidder && mark && !committee && (
        <footer className={`${styles.panel} ${styles.officerFooter}`}>
          <OfficerForm
            key={`${bidder.vendorDocumentId}-${criterion.key}-${mark.officerMarks}-${mark.aiMarks}-${mark.officerReason}`}
            scoring={scoring}
            bidder={bidder}
            criterion={criterion}
            mark={mark}
            editable={editable}
          />
          {errorMessage}
        </footer>
      )}
    </aside>
  );
};

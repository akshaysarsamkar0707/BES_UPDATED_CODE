import { useEffect, useRef, useState, type ReactNode } from "react";

import SchemeEditor from "./SchemeEditor";
import {
  criterionTypes,
  methods,
  rupees,
  technicalTotal,
  type Criterion,
  type Scheme,
} from "./scoringTypes";
import type { useScoring } from "./useScoring";
import styles from "./Marking.module.scss";

const subtitle: Record<string, string> = {
  L1: "L1 compliance",
  LCBS: "L1 with technical gate",
  QCBS: "Quality and cost",
  QBS: "Quality",
  FBS: "Fixed budget",
  CQS: "Consultants' qualifications",
  SSS: "Single source",
};

const rule = (scheme: Scheme) => {
  if (!scheme.method) return "The tender's method was not found. Edit the scheme and choose it.";
  const gate =
    scheme.minimumMarks !== null ? `Bidders scoring ${scheme.minimumMarks} or more qualify. ` : "";
  const weights =
    scheme.method === "QCBS" && scheme.technicalWeight !== null
      ? ` Technical ${scheme.technicalWeight}, price ${scheme.financialWeight}; technical marks ${
          scheme.relativeTechnical === true ? "measured against the highest bid" : "as scored"
        }.`
      : "";
  const budget =
    scheme.method === "FBS" && scheme.budget !== null ? ` Budget ${rupees(scheme.budget)}.` : "";

  return gate + methods[scheme.method].rule + weights + budget;
};

const MethodCard = ({
  scheme,
  action,
}: {
  scheme: Scheme;
  action?: ReactNode;
}) => {
  const usesMarks = scheme.method ? methods[scheme.method].usesMarks : false;
  const total = technicalTotal(scheme);
  const source = [
    scheme.methodClause,
    scheme.methodPage !== null ? `page ${scheme.methodPage}` : "",
  ].filter(Boolean);

  return (
    <div className={styles.methodCard}>
      <div>
        <span className={styles.cardLabel}>Method of selection</span>
        <p className={styles.methodName}>
          {scheme.method ?? <span className={styles.check}>Not found</span>}
          {scheme.method && <small>{subtitle[scheme.method]}</small>}
        </p>
        <p>{rule(scheme)}</p>
        {source.length > 0 && <p className={styles.note}>Source: {source.join(", ")}</p>}
      </div>
      <dl>
        <div>
          <dt>Qualifying score</dt>
          <dd>
            {usesMarks && scheme.minimumMarks !== null
              ? `${scheme.minimumMarks} / ${total}`
              : "N/A"}
          </dd>
        </div>
        <div>
          <dt>Total marks</dt>
          <dd>{usesMarks ? total : "N/A"}</dd>
        </div>
        <div>
          <dt>Weights T:F</dt>
          <dd>
            {scheme.method === "QCBS" && scheme.technicalWeight !== null
              ? `${scheme.technicalWeight}:${scheme.financialWeight}`
              : "N/A"}
          </dd>
        </div>
      </dl>
      {action && <div className={styles.cardAction}>{action}</div>}
    </div>
  );
};

const slabText = (c: Criterion) => {
  if (c.type === "committee") {
    return c.heads.length
      ? c.heads.map((h) => `${h.label}: ${h.marks ?? "not set"}`)
      : ["Heads not set"];
  }
  if (c.type === "judgement") return ["Judged on the documents"];
  return c.slabs.map((s) => `${s.label} → ${s.marks}`);
};

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

// A tender often repeats its title as the requirement; show the requirement only when it adds something.
const adds = (c: Criterion) => {
  const title = squash(c.title);
  const requirement = squash(c.requirement);
  return Boolean(requirement) && !title.includes(requirement) && !requirement.startsWith(title);
};

/** The wording of one criterion: two lines, opening in full when clicked. */
const Wording = ({ criterion }: { criterion: Criterion }) => {
  const [open, setOpen] = useState(false);
  const detail = adds(criterion) ? criterion.requirement : "";
  const full = detail ? `${criterion.title}. ${detail}` : criterion.title;

  return (
    <button
      type="button"
      className={`${styles.wording} ${open ? "" : styles.clamp}`}
      aria-expanded={open}
      title={open ? undefined : full}
      onClick={() => setOpen(!open)}
    >
      <strong>{criterion.title}</strong>
      {detail && <span> {detail}</span>}
    </button>
  );
};

interface Props {
  tenderDocumentId: string;
  scoring: ReturnType<typeof useScoring>;
  // Opened and closed by the pencil on the tab bar.
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/** Tender Analysis, Technical Criteria: check the marking scheme against the tender and lock it. */
const TechnicalCriteria = ({ tenderDocumentId, scoring, editing, onEditingChange }: Props) => {
  const { data, error, running, busy, frozen, act } = scoring;
  const [reason, setReason] = useState<string | null>(null);
  const asked = useRef("");

  const scheme = data?.scheme;
  const failed = data?.job.status === "FAILED";

  // Initialize the draft when the officer opens scheme review.
  useEffect(() => {
    if (!data || scheme || running || failed || frozen || editing) return;
    if (data.stage !== "NONE" && data.stage !== "DRAFT") return;
    if (asked.current === tenderDocumentId) return;

    asked.current = tenderDocumentId;
    act("/scheme/read");
  }, [act, data, editing, failed, frozen, running, scheme, tenderDocumentId]);

  const alert = error && (
    <p className={styles.alert} role="alert">
      {error}
    </p>
  );

  if (!data) {
    return <div className={styles.panel}>{alert || <p className={styles.muted}>Loading…</p>}</div>;
  }

  const { stage, flags, job, progress } = data;
  const locked = stage === "TECHNICAL" || stage === "PRICE";
  const usesMarks = scheme?.method ? methods[scheme.method].usesMarks : true;

  const status = (
    <>
      {alert}
      {running && (
        <p className={styles.progress} role="status">
          <i className="pi pi-spin pi-spinner" aria-hidden="true" /> {job.message ?? "Working"}…
        </p>
      )}
      {failed && (
        <p className={styles.alert} role="alert">
          {job.message ?? "The last run failed."}
          {!scheme && (
            <button type="button" disabled={frozen} onClick={() => act("/scheme/read")}>
              Try again
            </button>
          )}
        </p>
      )}
    </>
  );

  if (editing && !locked) {
    return (
      <div className={styles.panel}>
        {status}
        <SchemeEditor
          scheme={scheme ?? null}
          disabled={busy}
          onSave={(next) => act("/scheme", "PUT", next)}
          onCancel={() => onEditingChange(false)}
        />
      </div>
    );
  }

  if (!scheme) {
    return (
      <div className={styles.panel}>
        {status}
        {!running && !failed && <p className={styles.muted}>No marking scheme yet.</p>}
      </div>
    );
  }

  const total = technicalTotal(scheme);

  const action = !locked ? (
    <button
      type="button"
      className={styles.primary}
      disabled={frozen || !scheme.method}
      onClick={() => act("/lock")}
    >
      Confirm and lock
    </button>
  ) : reason === null ? (
    <>
      <span className={styles.note}>
        Locked by {progress.lockedBy}
        {progress.lockedDate && `, ${new Date(progress.lockedDate).toLocaleDateString("en-IN")}`}
      </span>
      <button type="button" disabled={frozen} onClick={() => setReason("")}>
        Unlock
      </button>
    </>
  ) : (
    <form
      className={styles.inline}
      onSubmit={async (event) => {
        event.preventDefault();
        if (await act("/unlock", "POST", { reason })) setReason(null);
      }}
    >
      <span className={styles.note}>Bids are marked again and prices cleared.</span>
      <input
        aria-label="Reason for unlocking"
        placeholder="Reason (required)"
        value={reason}
        autoFocus
        onChange={(event) => setReason(event.target.value)}
      />
      <button type="submit" disabled={frozen || !reason.trim()}>
        Unlock
      </button>
      <button type="button" onClick={() => setReason(null)}>
        Cancel
      </button>
    </form>
  );

  return (
    <div className={styles.panel}>
      {status}
      <MethodCard scheme={scheme} action={action} />

      {flags.length > 0 && (
        <ul className={styles.flags}>
          {flags.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>
      )}

      {!usesMarks ? (
        <p className={styles.muted}>
          No technical marking in this tender (method: {scheme.method}).
        </p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.scheme}>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Criterion</th>
                <th scope="col">Marks for</th>
                <th scope="col">Max</th>
              </tr>
            </thead>
            <tbody>
              {scheme.criteria.map((c) => (
                <tr key={c.key}>
                  <th scope="row">{c.code}</th>
                  <td>
                    <Wording criterion={c} />
                    <span className={styles.meta}>
                      <span>{criterionTypes[c.type]}</span>
                      {c.proof && <span>Proof: {c.proof}</span>}
                      {c.source === "tender" && <span className={styles.good}>Page {c.page}</span>}
                      {c.source === "check" && (
                        <span className={styles.warn}>Check against the tender</span>
                      )}
                      {c.source === "officer" && <span>Entered by officer</span>}
                    </span>
                  </td>
                  <td>
                    {slabText(c).map((line) => (
                      <span key={line} className={styles.slabLine}>
                        {line}
                      </span>
                    ))}
                  </td>
                  <td>
                    <strong>{c.maxMarks}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td colSpan={2}>
                  {scheme.criteria.length} criteria
                  {scheme.minimumMarks !== null && `, qualify at ${scheme.minimumMarks}`}
                </td>
                <td>
                  <strong>{total}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};

export default TechnicalCriteria;

import { useEffect, useState } from "react";

import { ExpandableContent } from "../../shared/expandable-text/ExpandableText";
import { showSonnerToastMassage } from "../../shared/sonner-toast-massage/toastMassageService";
import { useTokenStore } from '@/store/tokenStore';
import {
  useTechnicalCriteriaStore,
  type TechnicalCriteriaDocument,
  type TechnicalCriteriaItem,
} from "../../../services/criteria/technicalCriteria";
import { saveTechnicalCriteriaMarks } from "../../../services/criteria/technicalCriteriaMarks";
import list from "../criteria-classification-panel/CriteriaClassificationPanel.module.scss";
import CriteriaTabs, {
  type CriteriaViewTab,
} from "../criteria-classification-panel/CriteriaTabs";
import overview from "../compliance-overview-panel/ComplianceOverviewPanel.module.scss";
import { clauseMarks, figure, hasMarks, marksOf } from "./clauseMarks";
import styles from "./MarkingView.module.scss";

// The Technical tab of a tender without a locked scheme with marks: the bid's
// technical clauses, laid out as the marking view. The extraction marks each clause
// against the tender's marking table where it has one (maxMarks, awardedMarks); the
// officer may give other marks (officerMarks).

type Verdict = "MET" | "REVIEW" | "ZERO";

const verdictLabel: Record<Verdict, string> = {
  MET: "Met",
  REVIEW: "Review",
  ZERO: "Not met",
};

const verdict = (clause: TechnicalCriteriaItem): Verdict => {
  // Met only on a plain yes; "Partially Fulfilled", "Not Evaluated" and anything
  // unknown go to the officer.
  const ai = (clause.aiResult ?? "").trim().toLowerCase();
  if (/not fulfilled|not met|reject|fail|missing/.test(ai)) return "ZERO";
  if (/^(fulfilled|met|passed?|approved|compliant)$/.test(ai)) return "MET";
  return "REVIEW";
};

const isFound = (document: TechnicalCriteriaDocument) =>
  Boolean(document.extractedDocumentPaths) &&
  !/missing/i.test(document.extractedDocumentStatus ?? "");

const documentLabel = (document: TechnicalCriteriaDocument) =>
  document.extractedDocumentName || document.documentName || "Document";

const note = (clause: TechnicalCriteriaItem) => {
  const documents = clause.documents ?? [];
  const found = documents.filter(isFound).length;
  const head = `AI: ${clause.aiResult || "not assessed"}`;
  return documents.length
    ? `${head}, ${found} of ${documents.length} documents found`
    : head;
};

interface Fact {
  document: string;
  finding: string;
  file: TechnicalCriteriaDocument | undefined;
}

const sameName = (a: string | null | undefined, b: string) =>
  (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

// Evidence keys read "<document> ## Page <n> <opening words>". The page is the page
// of the original file, not of the merged PDF the viewer shows, so it is not used.
const factsOf = (clause: TechnicalCriteriaItem): Fact[] => {
  const evidence = clause.documentEvidence;
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) return [];

  const found = (clause.documents ?? []).filter(isFound);

  return Object.entries(evidence).map(([source, finding]) => {
    const document = source.split("##")[0].trim() || source;

    return {
      document,
      finding: typeof finding === "string" ? finding : JSON.stringify(finding),
      file:
        found.find((d) => sameName(d.extractedDocumentName, document)) ??
        found.find((d) => sameName(d.documentName, document)),
    };
  });
};

// Hidden for now, together with the Marking evidence section.
// marking_evidence is a list whose items may be text or objects.
// const evidenceText = (item: unknown) =>
//   typeof item === "string"
//     ? item
//     : item && typeof item === "object"
//       ? Object.entries(item)
//           .filter(([, value]) => value !== null && value !== "")
//           .map(([key, value]) => `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`)
//           .join(", ")
//       : String(item);

const clauseId = (clause: TechnicalCriteriaItem | undefined) =>
  clause?.technicalCriteriaId === undefined ? "" : String(clause.technicalCriteriaId);

/** The clause chosen in the store, or the first one. */
const useSelectedClause = () => {
  const clauses = useTechnicalCriteriaStore((state) => state.technicalCriteria);
  const selectedId = useTechnicalCriteriaStore((state) => state.selectedTechnicalCriteriaId);

  return clauses.find((clause) => clauseId(clause) === selectedId) ?? clauses[0];
};

interface ListProps {
  bidderName: string;
  // Why there are no marks yet.
  schemeNote: string;
  onTabChange: (tab: CriteriaViewTab) => void;
}

/** Left side of Criteria Mapping, Technical, for a tender not marked yet: the bid's clauses. */
export const ClauseMarkingList = ({ bidderName, schemeNote, onTabChange }: ListProps) => {
  const clauses = useTechnicalCriteriaStore((state) => state.technicalCriteria);
  const loading = useTechnicalCriteriaStore((state) => state.loading);
  const error = useTechnicalCriteriaStore((state) => state.error);
  const select = useTechnicalCriteriaStore((state) => state.setSelectedTechnicalCriteriaId);
  const selected = clauseId(useSelectedClause());
  const met = clauses.filter((clause) => verdict(clause) === "MET").length;
  const toReview = clauses.filter((clause) => verdict(clause) === "REVIEW").length;
  const marks = clauseMarks(clauses);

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
          {loading && <p className={list.criteriaState}>Loading technical criteria…</p>}
          {!loading && error && <p className={list.criteriaState}>{error}</p>}
          {!loading && !error && !clauses.length && (
            <p className={list.criteriaState}>No technical criteria available.</p>
          )}

          {!loading &&
            clauses.map((clause) => {
              const id = clauseId(clause);
              const result = verdict(clause);
              const name = [clause.clauseNo, clause.title].filter(Boolean).join(" ");

              return (
                <button
                  key={id}
                  type="button"
                  className={`${styles.row} ${styles[result]} ${
                    id === selected ? styles.selected : ""
                  }`}
                  title={`${name} (${verdictLabel[result]})`}
                  onClick={() => select(id)}
                >
                  <span className={styles.dot} aria-hidden="true" />
                  <span className={`${styles.name} ${styles.twoLines}`}>{name}</span>
                  <span className={`${styles.value} ${styles.valueStack}`}>
                    {/* A scored clause is titled "Score"; its status stays in the
                        dot colour, the AI line and the tooltip. */}
                    <span>{hasMarks(clause) ? "Score" : verdictLabel[result]}</span>
                    {hasMarks(clause) && (
                      <span className={styles.clauseMarks}>{marksOf(clause)}</span>
                    )}
                  </span>
                  <span className={styles.sub}>{note(clause)}</span>
                </button>
              );
            })}
        </div>

        {clauses.length > 0 && marks && (
          <div className={styles.total}>
            <span>
              Technical score{" "}
              <strong>
                {figure(marks.awarded)} / {figure(marks.outOf)}
              </strong>
            </span>
            <div className={styles.bar} aria-hidden="true">
              <i style={{ width: `${marks.outOf ? (marks.awarded / marks.outOf) * 100 : 0}%` }} />
            </div>
            <span>
              Clauses met {met} / {clauses.length}
              {toReview > 0 && `, ${toReview} to review`}
            </span>
          </div>
        )}
        {clauses.length > 0 && !marks && (
          <div className={styles.total}>
            <span>
              Clauses met{" "}
              <strong>
                {met} / {clauses.length}
              </strong>
            </span>
            <div className={styles.bar} aria-hidden="true">
              <i style={{ width: `${(met / clauses.length) * 100}%` }} />
            </div>
            <span>
              {toReview > 0 && `${toReview} to review. `}
              {schemeNote}
            </span>
          </div>
        )}
      </section>
    </aside>
  );
};

// The officer's marks for a clause, as on the scheme marking view: they start at the
// AI's; different marks need a reason. Keyed on the saved marks, so it starts over
// after each save and on each clause.
const OfficerMarksForm = ({ clause }: { clause: TechnicalCriteriaItem }) => {
  const token = useTokenStore((state) => state.accessToken);
  const setOfficerMarks = useTechnicalCriteriaStore((state) => state.setOfficerMarks);
  const id = clauseId(clause);
  const maxMarks = clause.maxMarks ?? 0;
  const aiMarks = clause.awardedMarks ?? null;
  const officerMarks = clause.officerMarks ?? null;
  const savedReason = clause.officerMarksReason?.trim() ?? "";

  const [marks, setMarks] = useState(String(officerMarks ?? aiMarks ?? ""));
  const [reason, setReason] = useState(savedReason);
  const [saving, setSaving] = useState(false);

  const value = marks.trim() === "" ? null : Number(marks);
  const valid = value !== null && Number.isFinite(value) && value >= 0 && value <= maxMarks;
  const isOverride = value !== null && value !== aiMarks;
  const why = isOverride ? reason.trim() : "";
  const recorded = value !== null && value === officerMarks && (!isOverride || why === savedReason);
  const canSave = !saving && valid && !recorded && (!isOverride || Boolean(why));

  const save = async (next: number | null, nextReason: string) => {
    setSaving(true);
    try {
      const result = await saveTechnicalCriteriaMarks(id, next, nextReason, token);
      setOfficerMarks(id, result.marks);
      showSonnerToastMassage("success", result.message);
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error ? error.message : "Failed to update the marks"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) void save(value, why);
      }}
    >
      <label>
        Officer marks (out of {figure(maxMarks)})
        <input
          type="number"
          step="any"
          min={0}
          max={maxMarks}
          value={marks}
          disabled={saving}
          onChange={(event) => setMarks(event.target.value)}
        />
      </label>
      {value !== null && !valid && (
        <p className={styles.bad}>Marks must be from 0 to {figure(maxMarks)}.</p>
      )}
      {isOverride && (
        <label>
          Override reason (required if changed)
          <textarea
            rows={2}
            value={reason}
            disabled={saving}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      )}
      {officerMarks !== null && clause.officerMarksBy && (
        <p className={styles.muted}>
          Recorded by {clause.officerMarksBy}: {figure(officerMarks)}
          {savedReason ? ` (${savedReason})` : ""}
        </p>
      )}
      <div className={styles.buttons}>
        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={!canSave}>
          {saving ? "Saving…" : recorded ? "Recorded" : isOverride ? "Override" : `Accept ${value ?? ""}`}
        </button>
        {officerMarks !== null && (
          <button
            type="button"
            className={styles.button}
            disabled={saving}
            onClick={() => void save(null, "")}
          >
            {aiMarks === null ? "Clear officer marks" : "Go back to the AI marks"}
          </button>
        )}
      </div>
    </form>
  );
};

interface PanelProps {
  // The document in the viewer.
  selectedFilePath: string | null;
  // Shows a document in the viewer; null clears it.
  onShowDocument: (document: TechnicalCriteriaDocument | null) => void;
}

/** Right side of Criteria Mapping, Technical, for a tender not marked yet: one clause. */
export const ClauseMarkingPanel = ({ selectedFilePath, onShowDocument }: PanelProps) => {
  const clause = useSelectedClause();
  const id = clauseId(clause);

  // A clause opens on its first document found.
  useEffect(() => {
    const found = (clause?.documents ?? []).filter(isFound);
    if (found.some((d) => d.extractedDocumentPaths === selectedFilePath)) return;
    onShowDocument(found[0] ?? null);
  }, [clause, onShowDocument, selectedFilePath]);

  if (!clause) {
    return (
      <aside className={overview.overviewPanel} aria-label="Marking">
        <header className={overview.panelHeader}>
          <h2>Marking</h2>
        </header>
        <div className={overview.panelBody}>
          <p className={overview.panelState}>No criterion selected</p>
        </div>
      </aside>
    );
  }

  const documents = clause.documents ?? [];
  const facts = factsOf(clause);
  const slabs = (clause.marksBreakdown ?? []).filter((slab) => slab?.condition);
  // Hidden for now, together with the Marking evidence section below.
  // const markingEvidence = Array.isArray(clause.markingEvidence) ? clause.markingEvidence : [];

  const show = (document: TechnicalCriteriaDocument) =>
    document.extractedDocumentPaths === selectedFilePath ? (
      <span className={styles.muted}>Shown</span>
    ) : (
      <button type="button" className={styles.page} onClick={() => onShowDocument(document)}>
        Show document
      </button>
    );

  return (
    <aside className={overview.overviewPanel} aria-label="Marking">
      <header className={overview.panelHeader}>
        <h2>Marking</h2>
      </header>

      <div className={overview.panelBody}>
        <div className={styles.panel}>
          <div>
            <h3>
              {clause.clauseNo} {clause.title}
            </h3>
            {hasMarks(clause) && (
              <p className={styles.awardedMarks}>
                Awarded marks <strong>{marksOf(clause)}</strong>
              </p>
            )}
            <p className={styles.awardedMarks}>
              AI result <strong>{clause.aiResult || "Not assessed"}</strong>
            </p>
            {clause.section && (
              <p className={styles.muted}>
                {clause.section}
                {typeof clause.sectionMaxMarks === "number" &&
                  `, section out of ${figure(clause.sectionMaxMarks)}`}
              </p>
            )}
            {clause.requirement && (
              <ExpandableContent key={id}>
                <p className={styles.muted}>{clause.requirement}</p>
              </ExpandableContent>
            )}
          </div>
        </div>

        <div className={styles.panel}>
          {slabs.length > 0 && (
            <>
              <h4>Marks for</h4>
              <ul className={styles.facts}>
                {slabs.map((slab, index) => (
                  <li key={index}>
                    {slab.group && slab.group !== slabs[index - 1]?.group && (
                      <span className={styles.muted}>{slab.group}</span>
                    )}
                    <span>
                      <span>{slab.condition}</span>
                      {typeof slab.marks === "number" && <b>{figure(slab.marks)}</b>}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* Hidden for now: Marking evidence section.
          {markingEvidence.length > 0 && (
            <>
              <h4>Marking evidence</h4>
              <ul className={styles.facts}>
                {markingEvidence.map((item, index) => (
                  <li key={index}>{evidenceText(item)}</li>
                ))}
              </ul>
            </>
          )}
          */}

          <h4>Facts found</h4>
          {facts.length === 0 ? (
            <p className={styles.muted}>Nothing relevant found.</p>
          ) : (
            <ul className={styles.facts}>
              {facts.map((fact, index) => (
                <li key={index}>
                  <span>
                    <strong>{fact.document}</strong>
                  </span>
                  <q>{fact.finding}</q>
                  {fact.file ? (
                    show(fact.file)
                  ) : (
                    <span className={styles.warn}>Document not found in the bid</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          <h4>Documents</h4>
          {documents.length === 0 ? (
            <p className={styles.muted}>No documents required.</p>
          ) : (
            <ul className={styles.facts}>
              {documents.map((document, index) => {
                const found = isFound(document);

                return (
                  <li key={document.technicalCriteriaWiseDocumentId ?? index}>
                    <span>
                      <strong>{documentLabel(document)}</strong>
                      <b className={found ? "" : styles.bad}>{found ? "Found" : "Missing"}</b>
                    </span>
                    {document.documentName &&
                      !sameName(document.documentName, documentLabel(document)) && (
                        <span className={styles.muted}>For: {document.documentName}</span>
                      )}
                    {found && show(document)}
                  </li>
                );
              })}
            </ul>
          )}

          {(clause.markingStatus || clause.markingReason || clause.reason) && (
            <dl className={styles.figures}>
              {clause.markingStatus && (
                <>
                  <dt>Marking</dt>
                  <dd>{clause.markingStatus}</dd>
                </>
              )}
              {clause.markingReason && (
                <>
                  <dt>Marks reason</dt>
                  <dd>
                    <ExpandableContent key={`marks-${id}`}>{clause.markingReason}</ExpandableContent>
                  </dd>
                </>
              )}
              {clause.reason && (
                <>
                  <dt>Reason</dt>
                  <dd>
                    <ExpandableContent key={`reason-${id}`}>{clause.reason}</ExpandableContent>
                  </dd>
                </>
              )}
            </dl>
          )}
        </div>
      </div>

      {hasMarks(clause) && (
        <footer className={`${styles.panel} ${styles.officerFooter} ${styles.officerStack}`}>
          <OfficerMarksForm
            key={`${id}-${clause.officerMarks ?? ""}-${clause.officerMarksReason ?? ""}`}
            clause={clause}
          />
        </footer>
      )}
    </aside>
  );
};

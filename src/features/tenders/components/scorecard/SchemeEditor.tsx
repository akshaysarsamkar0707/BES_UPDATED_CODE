import { useState } from "react";

import {
  criterionTypes,
  methods,
  type Criterion,
  type CriterionType,
  type Scheme,
  type SelectionMethod,
} from "./scoringTypes";
import styles from "./Marking.module.scss";

// Number fields are kept as text while being typed.
interface DraftSlab {
  label: string;
  min: string;
  max: string;
  marks: string;
}

type DraftCriterion = Omit<
  Criterion,
  "maxMarks" | "slabs" | "projectRules" | "windowYears" | "heads" | "groupMarks"
> & {
  id: number;
  maxMarks: string;
  groupMarks: string;
  windowYears: string;
  slabs: DraftSlab[];
  projectRules: { count: string; minEach: string }[];
  heads: { label: string; marks: string }[];
};

interface Draft {
  method: SelectionMethod | "";
  technicalWeight: string;
  financialWeight: string;
  minimumMarks: string;
  totalMarks: string;
  budget: string;
  tieRule: string;
  relativeTechnical: boolean;
  criteria: DraftCriterion[];
}

const text = (value: number | null | undefined) => (value == null ? "" : String(value));
const number = (value: string) => (value.trim() === "" ? null : Number(value));

const toDraft = (scheme: Scheme | null): Draft => ({
  method: scheme?.method ?? "",
  technicalWeight: text(scheme?.technicalWeight),
  financialWeight: text(scheme?.financialWeight),
  minimumMarks: text(scheme?.minimumMarks),
  totalMarks: text(scheme?.totalMarks),
  budget: text(scheme?.budget),
  tieRule: scheme?.tieRule ?? "",
  relativeTechnical: scheme?.relativeTechnical ?? false,
  criteria: (scheme?.criteria ?? []).map((c, id) => ({
    ...c,
    id,
    maxMarks: String(c.maxMarks),
    groupMarks: text(c.groupMarks),
    windowYears: text(c.windowYears),
    slabs: c.slabs.map((s) => ({
      label: s.label,
      min: text(s.min),
      max: text(s.max),
      marks: String(s.marks),
    })),
    projectRules: c.projectRules.map((r) => ({
      count: String(r.count),
      minEach: String(r.minEach),
    })),
    heads: c.heads.map((h) => ({ label: h.label, marks: text(h.marks) })),
  })),
});

const toScheme = (draft: Draft, before: Scheme | null): Scheme => ({
  method: draft.method || null,
  methodQuote: before?.methodQuote ?? "",
  methodPage: before?.methodPage ?? null,
  methodClause: before?.methodClause ?? "",
  technicalWeight: number(draft.technicalWeight),
  financialWeight: number(draft.financialWeight),
  relativeTechnical: draft.relativeTechnical,
  minimumMarks: number(draft.minimumMarks),
  totalMarks: number(draft.totalMarks),
  budget: number(draft.budget),
  tieRule: draft.tieRule.trim() || null,
  criteria: draft.criteria.map((c) => ({
    key: c.key,
    code: c.code,
    group: c.group,
    groupMarks: number(c.groupMarks),
    title: c.title,
    requirement: c.requirement,
    maxMarks: Number(c.maxMarks),
    type: c.type,
    unit: c.unit,
    slabs: c.slabs.map((s) => ({
      label: s.label,
      min: number(s.min),
      max: number(s.max),
      marks: Number(s.marks),
    })),
    projectRules: c.projectRules
      .filter((r) => r.count !== "" && r.minEach !== "")
      .map((r) => ({ count: Number(r.count), minEach: Number(r.minEach) })),
    windowYears: number(c.windowYears),
    heads: c.heads.map((h) => ({ label: h.label, marks: number(h.marks) })),
    absentRejects: c.absentRejects,
    proof: c.proof,
    clause: c.clause,
    source: c.source,
    quote: c.quote,
    page: c.page,
  })),
});

const blank = (id: number): DraftCriterion => ({
  id,
  key: null,
  code: "",
  group: "",
  groupMarks: "",
  title: "",
  requirement: "",
  maxMarks: "",
  type: "slab",
  unit: "",
  slabs: [],
  projectRules: [],
  windowYears: "",
  heads: [],
  absentRejects: false,
  proof: "",
  clause: "",
  source: "officer",
  quote: "",
  page: null,
});

const ranged = (type: CriterionType) =>
  type === "slab" || type === "sum_slab" || type === "count_slab";

interface Props {
  scheme: Scheme | null;
  disabled: boolean;
  onSave: (scheme: Scheme) => Promise<boolean>;
  onCancel: () => void;
}

const SchemeEditor = ({ scheme, disabled, onSave, onCancel }: Props) => {
  const [draft, setDraft] = useState(() => toDraft(scheme));

  const update = (next: Partial<Draft>) => setDraft({ ...draft, ...next });
  const updateLine = (id: number, next: Partial<DraftCriterion>) =>
    update({ criteria: draft.criteria.map((c) => (c.id === id ? { ...c, ...next } : c)) });

  const method = draft.method ? methods[draft.method] : null;
  const nextId = draft.criteria.reduce((highest, c) => Math.max(highest, c.id), 0) + 1;

  const input = (
    label: string,
    value: string,
    change: (value: string) => void,
    className?: string,
    numeric = false,
    placeholder = label
  ) => (
    <input
      aria-label={label}
      title={label}
      className={className}
      type={numeric ? "number" : "text"}
      step={numeric ? "any" : undefined}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      onChange={(event) => change(event.target.value)}
    />
  );

  const figure = (label: string, value: string, change: (value: string) => void) => (
    <label>
      {label}
      {input(label, value, change, undefined, true, "Not stated")}
    </label>
  );

  const remove = (label: string, action: () => void) => (
    <button type="button" aria-label={label} disabled={disabled} onClick={action}>
      <i className="pi pi-times" aria-hidden="true" />
    </button>
  );

  const add = (label: string, action: () => void) => (
    <button type="button" disabled={disabled} onClick={action}>
      {label}
    </button>
  );

  return (
    <>
      <div className={styles.methodRow}>
        <label className={styles.wide}>
          Selection method
          <select
            value={draft.method}
            disabled={disabled}
            onChange={(event) => update({ method: event.target.value as SelectionMethod })}
          >
            <option value="">Choose…</option>
            {Object.entries(methods).map(([code, m]) => (
              <option key={code} value={code}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {method?.usesMarks &&
          figure("Qualifying marks", draft.minimumMarks, (v) => update({ minimumMarks: v }))}
        {method?.usesMarks &&
          figure("Total marks stated", draft.totalMarks, (v) => update({ totalMarks: v }))}
        {draft.method === "QCBS" && (
          <>
            {figure("Technical weight %", draft.technicalWeight, (v) =>
              update({ technicalWeight: v })
            )}
            {figure("Price weight %", draft.financialWeight, (v) =>
              update({ financialWeight: v })
            )}
            <label className={styles.wide}>
              Technical score used
              <select
                value={draft.relativeTechnical ? "relative" : "absolute"}
                disabled={disabled}
                onChange={(event) =>
                  update({ relativeTechnical: event.target.value === "relative" })
                }
              >
                <option value="relative">Measured against the highest bid</option>
                <option value="absolute">Marks as scored</option>
              </select>
            </label>
          </>
        )}
        {draft.method === "FBS" &&
          figure("Budget (₹)", draft.budget, (v) => update({ budget: v }))}
        {(draft.method === "L1" || draft.method === "LCBS") && input("Tender price tie rule", draft.tieRule, (v) => update({ tieRule: v }), styles.wide)}
      </div>

      <ul className={styles.criteria}>
        {draft.criteria.map((c) => (
          <li key={c.id}>
            <div className={styles.lineHead}>
              {input("No.", c.code, (v) => updateLine(c.id, { code: v }), styles.code)}
              {input("Criterion", c.title, (v) => updateLine(c.id, { title: v }), styles.title)}
              <select
                aria-label="How it is marked"
                value={c.type}
                disabled={disabled}
                onChange={(event) =>
                  updateLine(c.id, { type: event.target.value as CriterionType })
                }
              >
                {Object.entries(criterionTypes).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
              {input("Marks", c.maxMarks, (v) => updateLine(c.id, { maxMarks: v }), styles.marksInput, true)}
            </div>

            <textarea
              aria-label="What the tender asks"
              rows={2}
              placeholder="What the tender asks"
              value={c.requirement}
              disabled={disabled}
              onChange={(event) => updateLine(c.id, { requirement: event.target.value })}
            />

            <div className={styles.lineHead}>
              {input("Section heading", c.group, (v) => updateLine(c.id, { group: v }), styles.title)}
              {input("Heading marks", c.groupMarks, (v) => updateLine(c.id, { groupMarks: v }), styles.marksInput, true)}
              {input("Proof required", c.proof, (v) => updateLine(c.id, { proof: v }), styles.title)}
              {input("Clause", c.clause, (v) => updateLine(c.id, { clause: v }), styles.code)}
            </div>

            {ranged(c.type) && (
              <>
                <div className={styles.lineHead}>
                  {input("Unit (Cr, years)", c.unit, (v) => updateLine(c.id, { unit: v }), styles.code)}
                  {input("Years counted", c.windowYears, (v) => updateLine(c.id, { windowYears: v }), styles.marksInput, true)}
                </div>

                {c.slabs.map((slab, index) => {
                  const change = (next: Partial<DraftSlab>) =>
                    updateLine(c.id, {
                      slabs: c.slabs.map((s, i) => (i === index ? { ...s, ...next } : s)),
                    });

                  return (
                    <div key={index} className={styles.slab}>
                      {input("Slab as worded", slab.label, (v) => change({ label: v }))}
                      {input("From", slab.min, (v) => change({ min: v }), styles.marksInput, true)}
                      {input("To", slab.max, (v) => change({ max: v }), styles.marksInput, true, "and above")}
                      {input("Gives marks", slab.marks, (v) => change({ marks: v }), styles.marksInput, true)}
                      {remove("Remove slab", () =>
                        updateLine(c.id, { slabs: c.slabs.filter((_, i) => i !== index) })
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {c.type === "sum_slab" &&
              c.projectRules.map((rule, index) => {
                const change = (next: Partial<{ count: string; minEach: string }>) =>
                  updateLine(c.id, {
                    projectRules: c.projectRules.map((r, i) =>
                      i === index ? { ...r, ...next } : r
                    ),
                  });

                return (
                  <div key={index} className={styles.slab}>
                    <span className={styles.note}>{index ? "or" : "Qualifying projects"}</span>
                    {input("How many", rule.count, (v) => change({ count: v }), styles.marksInput, true)}
                    {input("Each at least", rule.minEach, (v) => change({ minEach: v }), styles.marksInput, true)}
                    {remove("Remove rule", () =>
                      updateLine(c.id, {
                        projectRules: c.projectRules.filter((_, i) => i !== index),
                      })
                    )}
                  </div>
                );
              })}

            {c.type === "committee" &&
              c.heads.map((head, index) => {
                const change = (next: Partial<{ label: string; marks: string }>) =>
                  updateLine(c.id, {
                    heads: c.heads.map((h, i) => (i === index ? { ...h, ...next } : h)),
                  });

                return (
                  <div key={index} className={styles.slab}>
                    {input("Head", head.label, (v) => change({ label: v }))}
                    {input("Head marks", head.marks, (v) => change({ marks: v }), styles.marksInput, true)}
                    {remove("Remove head", () =>
                      updateLine(c.id, { heads: c.heads.filter((_, i) => i !== index) })
                    )}
                  </div>
                );
              })}

            <div className={styles.lineFoot}>
              {ranged(c.type) &&
                add("Add slab", () =>
                  updateLine(c.id, {
                    slabs: [...c.slabs, { label: "", min: "", max: "", marks: "" }],
                  })
                )}
              {c.type === "sum_slab" &&
                add("Add project rule", () =>
                  updateLine(c.id, {
                    projectRules: [...c.projectRules, { count: "", minEach: "" }],
                  })
                )}
              {c.type === "committee" && (
                <>
                  {add("Add head", () =>
                    updateLine(c.id, { heads: [...c.heads, { label: "", marks: "" }] })
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={c.absentRejects}
                      disabled={disabled}
                      onChange={(event) =>
                        updateLine(c.id, { absentRejects: event.target.checked })
                      }
                    />{" "}
                    Missing it rejects the bid
                  </label>
                </>
              )}
              {add("Remove criterion", () =>
                update({ criteria: draft.criteria.filter((x) => x.id !== c.id) })
              )}
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={styles.add}
        disabled={disabled}
        onClick={() => update({ criteria: [...draft.criteria, blank(nextId)] })}
      >
        Add criterion
      </button>

      <div className={styles.lockBar}>
        <button type="button" disabled={disabled} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className={styles.primary}
          disabled={disabled || !draft.method}
          onClick={async () => {
            if (await onSave(toScheme(draft, scheme))) onCancel();
          }}
        >
          Save scheme
        </button>
      </div>
    </>
  );
};

export default SchemeEditor;

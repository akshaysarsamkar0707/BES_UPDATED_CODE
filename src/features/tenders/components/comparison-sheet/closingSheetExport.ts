/*
 * The "Closing Comparison Sheet" workbook (.xlsx), in the layout of the reference
 * Closing_Comparison_Sheet_NTKMA_QCBS.xlsx: Summary, Ranking, Technical Marks and
 * Pre-qualification sheets with the same styles, live formulas, frozen panes,
 * drop-down lists and highlighting. Data comes from the compare sheet; ranks,
 * scores and the recommendation are Excel formulas, recalculated when the file opens.
 *
 * Written without a library: the parts are plain XML in an uncompressed zip.
 */
import type { BidderComparison, BidderComparisonCriteria } from "../../services/bidders/comparisonSheetStore";
import { bidderName, toNumber, type Standings } from "./standings";

export interface ClosingSheetInput {
  bidders: BidderComparison[];
  standings: Standings;
  tenderTitle: string;
  tenderReference: string;
  tieRule: string;
  officerSelected: string;
  officerReason: string;
  finalised: string;
}

// ---------------------------------------------------------------- styles
// Cell style ids of the reference workbook (cellXfs order below).
const S = {
  plain: 0, title: 1, note: 2, section: 3, cell: 4, input: 5, inputKey: 6, winner: 7,
  sheetTitle: 8, subtitle: 9, header: 10, link: 11, linkNumber: 12, price: 13,
  number: 14, priceHelper: 15, inputNumber: 16, total: 17, totalNumber: 18,
} as const;

const border = '<border><left style="thin"><color rgb="FFC5CCD2"/></left><right style="thin"><color rgb="FFC5CCD2"/></right><top style="thin"><color rgb="FFC5CCD2"/></top><bottom style="thin"><color rgb="FFC5CCD2"/></bottom><diagonal/></border>';
const top = '<alignment vertical="top" wrapText="1"/>';
const xf = (numFmt: number, font: number, fill: number, borderId: number, alignment = "") =>
  `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${borderId}" xfId="0"` +
  `${numFmt ? ' applyNumberFormat="1"' : ""}${font ? ' applyFont="1"' : ""}${fill ? ' applyFill="1"' : ""}` +
  `${borderId ? ' applyBorder="1"' : ""}${alignment ? ` applyAlignment="1">${alignment}</xf>` : "/>"}`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0"/></numFmts>
<fonts count="10">
<font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><name val="Arial"/></font>
<font><i/><sz val="11"/><color rgb="FF5B6670"/><name val="Arial"/></font>
<font><b/><sz val="11"/><name val="Arial"/></font>
<font><sz val="11"/><color rgb="FF0000FF"/><name val="Arial"/></font>
<font><b/><sz val="11"/><color rgb="FF0F7B63"/><name val="Arial"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
<font><b/><sz val="13"/><name val="Arial"/></font>
<font><sz val="11"/><color rgb="FF5B6670"/><name val="Arial"/></font>
<font><sz val="11"/><color rgb="FF008000"/><name val="Arial"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFF8E6"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0F7B63"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3F4EE"/></patternFill></fill>
</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${border}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="19">${[
  xf(0, 0, 0, 0), xf(0, 1, 0, 0), xf(0, 2, 0, 0), xf(0, 3, 0, 0),
  xf(0, 0, 0, 1, top), xf(0, 4, 0, 1, top), xf(0, 4, 2, 1, top), xf(0, 5, 0, 1, top),
  xf(0, 7, 0, 0), xf(0, 8, 0, 0), xf(0, 6, 3, 1, '<alignment vertical="center" wrapText="1"/>'),
  xf(0, 9, 0, 1, top), xf(2, 9, 0, 1, top), xf(164, 4, 0, 1, top), xf(2, 0, 0, 1, top),
  xf(164, 0, 0, 0), xf(2, 4, 0, 1, top), xf(0, 3, 4, 1, top), xf(2, 3, 4, 1, top),
].join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="2">
<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFDECEA"/></patternFill></fill></dxf>
<dxf><font><b/><name val="Arial"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFE3F4EE"/></patternFill></fill></dxf>
</dxfs>
<tableStyles count="0" defaultTableStyle="TableStyleMedium9" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;

// ---------------------------------------------------------------- cells and sheets
type Value = string | number | null | undefined;
interface Cell { s: number; v?: Value; f?: string }
type Row = { r: number; ht?: number; cells: Record<string, Cell> };

// Drops characters XML 1.0 does not allow: control characters other than tab, newline and return.
const allowed = (ch: string) => {
  const code = ch.charCodeAt(0);
  return (code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) && code !== 0xfffe && code !== 0xffff;
};

const xml = (text: string) =>
  Array.from(text).filter(allowed).join("")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const column = (index: number) => {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
};

const cellXml = (ref: string, { s, v, f }: Cell) => {
  if (f !== undefined) return `<c r="${ref}" s="${s}"><f>${xml(f)}</f></c>`;
  if (v === null || v === undefined || v === "") return `<c r="${ref}" s="${s}"/>`;
  if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`;
};

const colOrder = (ref: string) => ref.replace(/\d+/g, "").split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

interface SheetSpec {
  rows: Row[];
  cols: { min: number; max: number; width: number }[];
  view?: string;
  conditional?: string;
  validations?: { sqref: string; list: string }[];
}

const sheetXml = ({ rows, cols, view, conditional, validations }: SheetSpec) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
  `<sheetViews>${view ?? '<sheetView workbookViewId="0"/>'}</sheetViews>` +
  '<sheetFormatPr defaultRowHeight="15"/>' +
  `<cols>${cols.map((c) => `<col min="${c.min}" max="${c.max}" width="${c.width}" customWidth="1"/>`).join("")}</cols>` +
  `<sheetData>${rows.map(({ r, ht, cells }) =>
    `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${Object.entries(cells)
      .sort(([a], [b]) => colOrder(a) - colOrder(b))
      .map(([col, cell]) => cellXml(`${col}${r}`, cell)).join("")}</row>`).join("")}</sheetData>` +
  (conditional ?? "") +
  (validations?.length
    ? `<dataValidations count="${validations.length}">${validations.map((d) =>
      `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${d.sqref}"><formula1>${xml(`"${d.list}"`)}</formula1></dataValidation>`).join("")}</dataValidations>`
    : "") +
  '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/></worksheet>';

const frozen = (xSplit: number, ySplit: number, topLeft: string) =>
  `<sheetView workbookViewId="0"><pane xSplit="${xSplit}" ySplit="${ySplit}" topLeftCell="${topLeft}" activePane="bottomRight" state="frozen"/>` +
  `<selection pane="bottomRight" activeCell="${topLeft}" sqref="${topLeft}"/></sheetView>`;

// ---------------------------------------------------------------- data helpers
const short = (bidders: BidderComparison[]) => {
  const first = bidders.map((b) => bidderName(b).split(/\s+/)[0] || "Bidder");
  return bidders.map((b, i) => (first.filter((name) => name === first[i]).length > 1 ? bidderName(b).slice(0, 30) : first[i]));
};

const approvedOf = (status?: string | null) => String(status ?? "").toUpperCase() === "APPROVED";
const rejectedOf = (status?: string | null) => String(status ?? "").toUpperCase() === "REJECTED";

const documentsApproved = (bidder: BidderComparison) => {
  const documents = (bidder.vendorPqDocumnetList ?? []).filter(
    (d): d is Exclude<typeof d, null | string> => Boolean(d) && typeof d !== "string");
  return `${documents.filter((d) => approvedOf(d.manuallyPqScrutinyStatus)).length} / ${documents.length}`;
};

const criteriaMet = (criteria: BidderComparisonCriteria[] | null | undefined) => {
  const list = criteria ?? [];
  return `${list.filter((c) => approvedOf(c.manuallyPqScrutinyStatus)).length} / ${list.length}`;
};

const commercialResult = (bidder: BidderComparison) => {
  const list = bidder.commercial?.criteria ?? [];
  if (list.some((c) => rejectedOf(c.manuallyPqScrutinyStatus))) return "Fail";
  if (list.length && list.every((c) => approvedOf(c.manuallyPqScrutinyStatus))) return "Pass";
  return `Pending (${criteriaMet(list)})`;
};

// ---------------------------------------------------------------- workbook
export const buildClosingSheet = (input: ClosingSheetInput) => {
  const { bidders, standings } = input;
  const n = bidders.length;
  const last = 4 + n; // last bidder row on Ranking
  const names = bidders.map(bidderName);
  const labels = short(bidders);
  const priceOf = new Map(standings.rows.map((row) => [row.bidder, row.price]));

  // Technical Marks: one row per clause, in the order the bids list them.
  const clauses: { key: string; code: string; title: string; max: number | null }[] = [];
  for (const bidder of bidders) {
    for (const c of bidder.technical?.criteria ?? []) {
      const key = (c.clauseNo || c.title || "").trim();
      if (!key || clauses.some((x) => x.key === key)) continue;
      clauses.push({ key, code: c.clauseNo ?? "", title: c.title ?? "", max: toNumber(c.maxMarks) });
    }
  }
  const totalRow = clauses.length + 2;
  const finalCol = (i: number) => column(3 + i * 3 + 2);

  const summary: SheetSpec = {
    cols: [{ min: 1, max: 1, width: 36 }, { min: 2, max: 2, width: 70 }],
    view: '<sheetView tabSelected="1" workbookViewId="0"/>',
    validations: [{ sqref: "B7", list: "LCBS,QCBS" }, { sqref: "B11", list: "Yes,No" }],
    rows: [
      { r: 1, ht: 18, cells: { A: { s: S.title, v: "Closing Bidder Comparison Sheet" } } },
      { r: 2, cells: { A: { s: S.note, v: "Blue cells are inputs (scheme from Tender Analysis, prices from the opened BoQ). Black cells are formulas. Do not edit formulas." } } },
      { r: 4, cells: { A: { s: S.section, v: "Evaluation scheme" } } },
      { r: 5, ht: 28.5, cells: { A: { s: S.cell, v: "Tender" }, B: { s: S.input, v: input.tenderTitle } } },
      { r: 6, cells: { A: { s: S.cell, v: "Reference / Tender ID" }, B: { s: S.inputKey, v: input.tenderReference } } },
      { r: 7, cells: { A: { s: S.cell, v: "Selection method (LCBS or QCBS)" }, B: { s: S.input, v: standings.method } } },
      { r: 8, cells: { A: { s: S.cell, v: "Technical gate (minimum T)" }, B: { s: S.input, v: standings.threshold } } },
      { r: 9, cells: { A: { s: S.cell, v: "Technical weight % (QCBS)" }, B: { s: S.input, v: standings.technicalWeight } } },
      { r: 10, cells: { A: { s: S.cell, v: "Financial weight % (QCBS)" }, B: { s: S.input, v: standings.financialWeight } } },
      { r: 11, cells: { A: { s: S.cell, v: "Normalise T to highest (QCBS)" }, B: { s: S.input, v: standings.normalise ? "Yes" : "No" } } },
      { r: 12, cells: { A: { s: S.cell, v: "Price compared" }, B: { s: S.input, v: "Total quoted price incl. taxes, as read from the financial bid" } } },
      { r: 13, cells: { A: { s: S.cell, v: "Tie rule" }, B: { s: S.input, v: input.tieRule } } },
      { r: 14, cells: { A: { s: S.cell, v: "Source clause" }, B: { s: S.input, v: "Evaluation scheme extracted in Tender Analysis" } } },
      { r: 16, cells: { A: { s: S.section, v: "Result" } } },
      { r: 17, cells: { A: { s: S.cell, v: "Bids received" }, B: { s: S.cell, f: `COUNTA(Ranking!B5:B${last})` } } },
      { r: 18, cells: { A: { s: S.cell, v: "Passed pre-qualification" }, B: { s: S.cell, f: `COUNTIF(Ranking!C5:C${last},"Passed")` } } },
      { r: 19, cells: { A: { s: S.cell, v: "Qualified (T ≥ gate)" }, B: { s: S.cell, f: `COUNTIF(Ranking!E5:E${last},"Qualified")` } } },
      { r: 20, cells: { A: { s: S.cell, v: "Status" }, B: { s: S.cell, f:
        `IF(B19=0,"No bidder above the gate",IF(COUNTIFS(Ranking!E5:E${last},"Qualified",Ranking!F5:F${last},"")>0,"Waiting for prices",IF(COUNTIF(Ranking!K5:K${last},1)>1,"Tie - refer to committee","Ranked")))` } } },
      { r: 21, cells: { A: { s: S.cell, v: "Recommended winner" }, B: { s: S.winner, f: `IF(B20="Ranked",INDEX(Ranking!B5:B${last},MATCH(1,Ranking!K5:K${last},0)),"-")` } } },
      { r: 22, cells: { A: { s: S.cell, v: "Officer selected bidder" }, B: { s: S.input, v: input.officerSelected } } },
      { r: 23, cells: { A: { s: S.cell, v: "Reason (required if different)" }, B: { s: S.input, v: input.officerReason } } },
      { r: 24, cells: { A: { s: S.cell, v: "Finalised by / on" }, B: { s: S.input, v: input.finalised } } },
    ],
  };

  const E = `$E$5:$E$${last}`;
  const ranking: SheetSpec = {
    cols: [
      { min: 1, max: 1, width: 5 }, { min: 2, max: 2, width: 38 }, { min: 3, max: 3, width: 16 },
      { min: 4, max: 5, width: 14 }, { min: 6, max: 6, width: 18 }, { min: 7, max: 8, width: 12 },
      { min: 9, max: 9, width: 14 }, { min: 10, max: 10, width: 13 }, { min: 11, max: 11, width: 12 },
      { min: 12, max: 12, width: 11 }, { min: 13, max: 13, width: 30 },
    ],
    view: frozen(2, 4, "C5"),
    conditional: `<conditionalFormatting sqref="A5:M${last}">` +
      `<cfRule type="expression" dxfId="1" priority="1"><formula>${xml('$M5="Recommended winner"')}</formula></cfRule>` +
      `<cfRule type="expression" dxfId="0" priority="2"><formula>${xml('LEFT($M5,3)="Out"')}</formula></cfRule></conditionalFormatting>`,
    rows: [
      { r: 1, ht: 16.5, cells: { A: { s: S.sheetTitle, v: "Ranking" } } },
      { r: 2, cells: { A: { s: S.subtitle, f:
        'Summary!B7&" · gate "&Summary!B8&IF(Summary!B7="QCBS"," · F = "&Summary!B9/100&" × T + "&Summary!B10/100&" × C · C = 100 × lowest qualified price ÷ price","  · lowest price among qualified bidders wins")' } } },
      { r: 4, ht: 30, cells: {
        ...Object.fromEntries(["#", "Bidder", "Pre-qualification", "Technical score T", "Gate result", "Price incl. tax (₹)",
          "Technical rank", "T used (QCBS)", "Financial score C", "Final score F", "Final rank no.", "Final rank", "Result"]
          .map((text, i): [string, Cell] => [column(i), { s: S.header, v: text }])),
        O: { s: S.note, v: "Helper: qualified T" }, P: { s: S.note, v: "Helper: qualified price" },
      } },
      ...bidders.map((bidder, i): Row => {
        const r = 5 + i;
        return { r, cells: {
          A: { s: S.cell, v: i + 1 },
          B: { s: S.cell, f: `'Pre-qualification'!A${i + 2}` },
          C: { s: S.link, f: `'Pre-qualification'!E${i + 2}` },
          D: { s: S.linkNumber, f: `'Technical Marks'!${finalCol(i)}${totalRow}` },
          E: { s: S.cell, f: `IF(AND(C${r}="Passed",D${r}>=Summary!$B$8),"Qualified",IF(C${r}<>"Passed","Failed PQ","Below gate"))` },
          F: { s: S.price, v: priceOf.get(bidder) ?? null },
          G: { s: S.cell, f: `IF(E${r}="Qualified","T"&(COUNTIFS(${E},"Qualified",$D$5:$D$${last},">"&D${r})+1),"-")` },
          H: { s: S.number, f: `IF(AND(Summary!$B$7="QCBS",E${r}="Qualified"),IF(Summary!$B$11="Yes",D${r}/MAX($O$5:$O$${last})*100,D${r}),"")` },
          I: { s: S.number, f: `IF(AND(Summary!$B$7="QCBS",E${r}="Qualified",N(F${r})>0),MIN($P$5:$P$${last})/F${r}*100,"")` },
          J: { s: S.number, f: `IF(I${r}="","",Summary!$B$9/100*H${r}+Summary!$B$10/100*I${r})` },
          K: { s: S.cell, f: `IF(OR(E${r}<>"Qualified",COUNTIFS(${E},"Qualified",$F$5:$F$${last},"")>0),"",IF(Summary!$B$7="QCBS",COUNTIFS(${E},"Qualified",$J$5:$J$${last},">"&J${r})+1,COUNTIFS(${E},"Qualified",$F$5:$F$${last},"<"&F${r})+1))` },
          L: { s: S.cell, f: `IF(K${r}="","-",IF(Summary!$B$7="QCBS","H","L")&K${r})` },
          M: { s: S.cell, f: `IF(E${r}="Failed PQ","Out - failed pre-qualification",IF(E${r}="Below gate","Out - below gate, price sealed",IF(K${r}="","Waiting for price",IF(AND(K${r}=1,Summary!$B$20="Ranked"),"Recommended winner",IF(K${r}=1,"Tie - refer to committee","Qualified")))))` },
          O: { s: S.plain, f: `IF(E${r}="Qualified",D${r},"")` },
          P: { s: S.priceHelper, f: `IF(AND(E${r}="Qualified",N(F${r})>0),F${r},"")` },
        } };
      }),
      { r: last + 2, cells: { A: { s: S.note, v: "Disqualified bidders keep a blank price (sealed) and never affect another bidder's C. Ranks and scores recalculate when marks, prices or the scheme change." } } },
    ],
  };

  const reasonsCol = column(3 + n * 3);
  const technical: SheetSpec = {
    cols: [
      { min: 1, max: 1, width: 8 }, { min: 2, max: 2, width: 38 }, { min: 3, max: 3, width: 7 },
      ...(n ? [{ min: 4, max: 3 + n * 3, width: 12 }] : []),
      { min: 4 + n * 3, max: 4 + n * 3, width: 40 },
    ],
    view: frozen(3, 1, "D2"),
    rows: [
      { r: 1, ht: 30, cells: {
        A: { s: S.header, v: "Code" }, B: { s: S.header, v: "Criterion" }, C: { s: S.header, v: "Max" },
        ...Object.fromEntries(labels.flatMap((label, i): [string, Cell][] => [
          [column(3 + i * 3), { s: S.header, v: `${label} - AI` }],
          [column(4 + i * 3), { s: S.header, v: `${label} - Officer` }],
          [column(5 + i * 3), { s: S.header, v: `${label} - Final` }],
        ])),
        [reasonsCol]: { s: S.header, v: "Override reasons" },
      } },
      ...clauses.map((clause, k): Row => {
        const r = k + 2;
        const reasons: string[] = [];
        const cells: Record<string, Cell> = {
          A: { s: S.cell, v: clause.code }, B: { s: S.cell, v: clause.title }, C: { s: S.cell, v: clause.max },
        };
        bidders.forEach((bidder, i) => {
          const c = (bidder.technical?.criteria ?? []).find((x) => (x.clauseNo || x.title || "").trim() === clause.key);
          const ai = toNumber(c?.awardedMarks);
          const officer = toNumber(c?.officerMarks);
          const [aiCol, officerCol, final] = [column(3 + i * 3), column(4 + i * 3), column(5 + i * 3)];
          cells[aiCol] = ai === null ? { s: S.number } : { s: S.inputNumber, v: ai };
          cells[officerCol] = officer === null ? { s: S.number } : { s: S.inputNumber, v: officer };
          cells[final] = { s: S.number, f: `IF(${officerCol}${r}<>"",${officerCol}${r},${aiCol}${r})` };
          if (officer !== null && c?.officerMarksReason?.trim()) reasons.push(`${labels[i]}: ${c.officerMarksReason.trim()}`);
        });
        cells[reasonsCol] = { s: S.cell, v: reasons.join("\n") };
        return { r, cells };
      }),
      { r: totalRow, cells: {
        A: { s: S.total, v: "Total" }, B: { s: S.total }, C: { s: S.total, f: `SUM(C2:C${totalRow - 1})` },
        ...Object.fromEntries(bidders.flatMap((_, i): [string, Cell][] => [
          [column(3 + i * 3), { s: S.totalNumber }],
          [column(4 + i * 3), { s: S.totalNumber }],
          [column(5 + i * 3), { s: S.totalNumber, f: `SUM(${column(5 + i * 3)}2:${column(5 + i * 3)}${totalRow - 1})` }],
        ])),
        [reasonsCol]: { s: S.total },
      } },
      { r: totalRow + 2, cells: { A: { s: S.note, v: "AI = marks proposed by BES from extracted facts. Officer = confirmed or overridden marks. Final = Officer if entered, else AI. Committee criteria have no AI marks." } } },
    ],
  };

  const prequalification: SheetSpec = {
    cols: [
      { min: 1, max: 1, width: 38 }, { min: 2, max: 2, width: 18 }, { min: 3, max: 3, width: 16 },
      { min: 4, max: 4, width: 22 }, { min: 5, max: 5, width: 14 }, { min: 6, max: 6, width: 44 },
    ],
    validations: n ? [{ sqref: `E2:E${n + 1}`, list: "Passed,Failed" }] : [],
    rows: [
      { r: 1, ht: 30, cells: Object.fromEntries(["Bidder", "Documents approved", "PQ criteria met", "Commercial criteria met", "PQ result", "Remarks"]
        .map((text, i): [string, Cell] => [column(i), { s: S.header, v: text }])) },
      ...bidders.map((bidder, i): Row => {
        const decision = String(bidder.finalQualifyingStatus ?? "").toUpperCase();
        const remarks = [
          bidder.finalSelectionComment?.trim() || (decision === "QUALIFY" || decision === "DISQUALIFY" ? "" : "Officer decision pending"),
          bidder.financialAmountsMatch === false ? "Quoted amount in figures and words differ; check the financial bid." : "",
        ].filter(Boolean).join(" ");
        return { r: i + 2, cells: {
          A: { s: S.cell, v: names[i] },
          B: { s: S.input, v: documentsApproved(bidder) },
          C: { s: S.input, v: criteriaMet(bidder.prequalification?.criteria) },
          D: { s: S.input, v: commercialResult(bidder) },
          E: { s: S.input, v: decision === "DISQUALIFY" ? "Failed" : "Passed" },
          F: { s: S.cell, v: remarks },
        } };
      }),
    ],
  };

  const sheets: [string, SheetSpec][] = [
    ["Summary", summary], ["Ranking", ranking], ["Technical Marks", technical], ["Pre-qualification", prequalification],
  ];

  const files: [string, string][] = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets
      .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets
      .map(([name], i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191028" fullCalcOnLoad="1"/></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", STYLES],
    ...sheets.map(([, spec], i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(spec)]),
  ];

  return zip(files);
};

export const closingSheetFileName = (reference: string, method: string) =>
  `Closing_Comparison_Sheet_${reference.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "Tender"}_${method}.xlsx`;

export const downloadClosingSheet = (input: ClosingSheetInput) => {
  const blob = new Blob([buildClosingSheet(input)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = closingSheetFileName(input.tenderReference, input.standings.method);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

// ---------------------------------------------------------------- zip (stored, no compression)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (data: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export const zip = (files: [string, string][]) => {
  const encoder = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const [name, text] of files) {
    const nameBytes = encoder.encode(name);
    const data = encoder.encode(text);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, time, true); lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true); lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, time, true);
    cv.setUint16(14, date, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true); cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    locals.push(local, data);
    centrals.push(central);
    offset += local.length + data.length;
  }

  const centralSize = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + end.length);
  let at = 0;
  for (const part of [...locals, ...centrals, end]) { out.set(part, at); at += part.length; }
  return out;
};

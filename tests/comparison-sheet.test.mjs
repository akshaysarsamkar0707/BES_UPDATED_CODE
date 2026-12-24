import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchPath } from 'react-router-dom';

const source = './src/features/tenders';
async function loadModules(root) {
  const result = await build({
    stdin: { contents: `export { computeStandings } from ${JSON.stringify(`${root}/components/${root === source ? 'comparison-sheet' : 'screen/commpare-sheet'}/standings.ts`)}; export { buildClosingSheet, closingSheetFileName } from ${JSON.stringify(`${root}/components/${root === source ? 'comparison-sheet' : 'screen/commpare-sheet'}/closingSheetExport.ts`)}; ${root === source ? `export { useCommpareSheetStore } from '${source}/services/bidders/comparisonSheetStore'; export { useBidCloseStore } from '${source}/services/bidders/bidCloseStore'; export { COMPARISON_ROUTES } from '${source}/components/comparison-sheet/comparison-sheet.routes';` : ''}`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'esm',
    alias: { '@': `${process.cwd()}/src` },
    define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_API_BASE_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { computeStandings, buildClosingSheet, closingSheetFileName, useCommpareSheetStore, useBidCloseStore, COMPARISON_ROUTES } = await loadModules(source);
const scheme = { selection_method: 'LCBS', minimum_technical_score: 6, total_technical_marks: 10 };
const bidder = (id, price, marks, extra = {}) => ({ vendorDocumentId: id, vendorCompanyName: `Bidder ${id}`, financialPrice: price, technical: { criteria: [{ clauseNo: 'A', maxMarks: 10, awardedMarks: marks }] }, ...extra });

test('both reference comparison route spellings match their configured paths', () => {
  assert.equal(COMPARISON_ROUTES.length, 2);
  for (const path of ['/compare-sheet', '/commpare-sheet']) assert.ok(COMPARISON_ROUTES.some((route) => matchPath(route, path)));
});

test('ranks qualified LCBS bidders, respects overrides and seals disqualified prices', () => {
  const bidders = [bidder(1, 200, 8), bidder(2, 100, 9, { finalQualifyingStatus: 'DISQUALIFY' }), bidder(3, 150, 9, { technical: { criteria: [{ clauseNo: 'A', maxMarks: 10, awardedMarks: 9, officerMarks: 5 }] } })];
  const result = computeStandings(bidders, scheme);
  assert.equal(result.winner.id, '1');
  assert.equal(result.rows.find((row) => row.id === '2').price, null);
  assert.equal(result.rows.find((row) => row.id === '3').gate, 'Below gate');
});

test('does not choose a winner for a price tie or missing qualified price', () => {
  const tied = computeStandings([bidder(1, 100, 8), bidder(2, 100, 9)], scheme);
  assert.equal(tied.status, 'Tie - refer to committee');
  assert.equal(tied.winner, null);
  const missing = computeStandings([bidder(1, 100, 8), bidder(2, null, 9)], scheme);
  assert.equal(missing.status, 'Waiting for prices');
  assert.equal(missing.winner, null);
});

test('applies the reference QCBS weighted score', () => {
  const result = computeStandings([bidder(1, 100, 80, { technical: { criteria: [{ maxMarks: 100, awardedMarks: 80 }] } }), bidder(2, 200, 90, { technical: { criteria: [{ maxMarks: 100, awardedMarks: 90 }] } })], { selection_method: 'QCBS', minimum_technical_score: 60, total_technical_marks: 100, technical_weightage: 80, financial_weightage: 20 });
  assert.equal(result.rows.find((row) => row.id === '1').finalScore, 84);
  assert.equal(result.rows.find((row) => row.id === '2').finalScore, 82);
  assert.equal(result.winner.id, '1');
});

test('clears old comparison data and ignores stale tender responses', async () => {
  const pending = [];
  globalThis.fetch = (url) => new Promise((resolve) => pending.push({ url, resolve }));
  const first = useCommpareSheetStore.getState().getBidderComparisonSheet(1);
  const second = useCommpareSheetStore.getState().getBidderComparisonSheet(2);
  pending[1].resolve(Response.json({ data: { tenderDocumentId: 2, bidders: [bidder(2, 100, 8)] } }));
  await second;
  pending[0].resolve(Response.json({ data: { tenderDocumentId: 1 } }));
  await first;
  assert.equal(useCommpareSheetStore.getState().comparisonSheet.tenderDocumentId, 2);
  globalThis.fetch = async () => Response.json({ status: false, message: 'Unavailable' });
  await useCommpareSheetStore.getState().getBidderComparisonSheet(3);
  assert.equal(useCommpareSheetStore.getState().comparisonSheet, null);
  assert.equal(useCommpareSheetStore.getState().error, 'Unavailable');
});

test('preserves the reference closing API parameter and surfaces failure', async () => {
  let url;
  globalThis.fetch = async (path) => { url = path; return Response.json({ status: false, message: 'Cannot close' }); };
  await assert.rejects(useBidCloseStore.getState().closeCompairBid(144), /Cannot close/);
  assert.equal(url, '/api/vendor/closedCompairBid?tenderDocumnetId=144');
});

test('exports a workbook containing the current tender and comparison sheets', () => {
  const bidders = [bidder(1, 100, 8)];
  const input = { bidders, standings: computeStandings(bidders, scheme), tenderTitle: 'Tender & One', tenderReference: 'T-144', tieRule: '', officerSelected: '', officerReason: '', finalised: '' };
  const text = new TextDecoder().decode(buildClosingSheet(input));
  assert.match(text, /Tender &amp; One/);
  assert.match(text, /xl\/worksheets\/sheet1.xml/);
  assert.match(text, /Bidder 1/);
  assert.equal(closingSheetFileName('T-144', 'LCBS'), 'Closing_Comparison_Sheet_T_144_LCBS.xlsx');
});

const referenceRoot = 'D:/BES_REACT/Bid-Evaluation-System/portal/src';
test('workbook and standings match the reference for identical input', { skip: !existsSync(referenceRoot) }, async () => {
  const reference = await loadModules(referenceRoot);
  const bidders = [bidder(1, 100, 8), bidder(2, 200, 9)];
  const input = { bidders, standings: computeStandings(bidders, scheme), tenderTitle: 'Tender & One', tenderReference: 'T-144', tieRule: '', officerSelected: '', officerReason: '', finalised: '' };
  assert.deepEqual(computeStandings(bidders, scheme), reference.computeStandings(bidders, scheme));
  assert.deepEqual(buildClosingSheet(input), reference.buildClosingSheet(input));
});

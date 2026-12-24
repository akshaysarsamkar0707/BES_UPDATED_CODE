import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchPath } from 'react-router-dom';

const localRoot = './src/features/tenders/components/scorecard';
const referenceRoot = 'D:/BES_REACT/Bid-Evaluation-System/portal/src/components/screen/scorecard';
async function loadScoring(root) {
  const local = root === localRoot;
  const entry = `export { rankBidders, clauseRows, toCsv, verdictOf } from ${JSON.stringify(`${root}/scoring.ts`)}; export { technicalTotal, standingOf } from ${JSON.stringify(`${root}/scoringTypes.ts`)}; ${local ? `export { SCORECARD_ROUTE, scorecardPath, scorecardReviewPath, isScoringFrozen } from '${localRoot}/scorecard.utils'; export { useBidScoringStore } from './src/features/tenders/services/bidders/bidScoringStore';` : ''}`;
  const result = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, platform: 'node', format: 'esm', alias: { '@': `${process.cwd()}/src` }, define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' } });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const { rankBidders, clauseRows, toCsv, verdictOf, technicalTotal, SCORECARD_ROUTE, scorecardPath, scorecardReviewPath, isScoringFrozen, useBidScoringStore } = await loadScoring(localRoot);
const clause = (section, clauseNo, aiResult, officerStatus = null) => ({ section, clauseNo, title: `Clause ${clauseNo}`, requirement: null, aiResult, reason: null, documentEvidence: null, documentsRequired: null, officerStatus, officerName: null });
const bidder = (id, clauses, overrides = {}) => ({ vendorDocumentId: id, vendorCompanyName: `Bidder ${id}`, fileName: `bid-${id}.pdf`, uploadStatus: 'COMPLETED', finalQualifyingStatus: null, finalComment: null, clauses, documents: [], ...overrides });

test('scorecard route and review links retain tender, vendor and file identifiers', () => {
  assert.ok(matchPath(SCORECARD_ROUTE, '/scorecard'));
  assert.equal(scorecardPath('14/4'), '/scorecard?tenderDocumentId=14%2F4');
  const url = new URL(scorecardReviewPath('144', 9, 'bid & offer.pdf'), 'http://localhost');
  assert.equal(url.pathname, '/mapping-criteria');
  assert.equal(url.searchParams.get('tenderDocumentId'), '144');
  assert.equal(url.searchParams.get('vendorDocumentId'), '9');
  assert.equal(url.searchParams.get('fileName'), 'bid & offer.pdf');
});

test('officer decisions override AI and unassessed clauses do not distort the score', () => {
  const clauses = [clause('PRE_QUALIFICATION', '1', 'Not fulfilled', 'APPROVED'), clause('COMMERCIAL', '2', 'Partial'), clause('COMMERCIAL', '3', 'Not evaluated')];
  assert.equal(verdictOf(clauses[0]), 'met');
  const [score] = rankBidders([bidder(1, clauses)]);
  assert.equal(score.score, 75);
  assert.equal(score.unassessed, 1);
  assert.equal(score.bySection.COMMERCIAL.score, 50);
});

test('excludes processing bids and does not rank disqualified bidders', () => {
  const scored = rankBidders([bidder(1, [clause('PRE_QUALIFICATION', '1', 'Fulfilled')]), bidder(2, [clause('PRE_QUALIFICATION', '1', 'Fulfilled')], { finalQualifyingStatus: 'DISQUALIFY' }), bidder(3, [], { uploadStatus: 'PROCESSING' })]);
  assert.equal(scored.length, 2);
  assert.equal(scored.find((item) => item.bidder.vendorDocumentId === 1).rank, 1);
  assert.equal(scored.find((item) => item.bidder.vendorDocumentId === 2).rank, null);
});

test('CSV escaping protects spreadsheet formulas and technical maxima use shared scheme data', () => {
  const scores = rankBidders([bidder(1, [clause('COMMERCIAL', '1', 'Fulfilled')], { vendorCompanyName: '=unsafe' })]);
  assert.match(toCsv(scores, clauseRows(scores)), /"'=unsafe"/);
  assert.equal(technicalTotal({ criteria: [{ maxMarks: 10 }, { maxMarks: 5 }] }), 15);
});

test('freezes scoring during busy, running, closed and finalised states', () => {
  assert.equal(isScoringFrozen(null, false), false);
  assert.equal(isScoringFrozen(null, true), true);
  assert.equal(isScoringFrozen({ job: { status: 'RUNNING' } }, false), true);
  assert.equal(isScoringFrozen({ job: { status: 'IDLE' }, closed: true }, false), true);
  assert.equal(isScoringFrozen({ job: { status: 'IDLE' }, decision: { finalisedDate: '2026-01-01' } }, false), true);
});

test('failed scoring decisions report failure and leave scoring data unchanged', async () => {
  globalThis.fetch = async () => Response.json({ status: false, message: 'Decision rejected' });
  const before = useBidScoringStore.getState().data;
  assert.equal(await useBidScoringStore.getState().change('/decision', 'PUT', '144', null, { choice: 1 }), false);
  assert.equal(useBidScoringStore.getState().data, before);
  assert.equal(useBidScoringStore.getState().busy, false);
  assert.equal(useBidScoringStore.getState().error, 'Decision rejected');
});

test('scoring and CSV match the local reference for representative inputs', { skip: !existsSync(referenceRoot) }, async () => {
  const reference = await loadScoring(referenceRoot);
  const bidders = [bidder(1, [clause('PRE_QUALIFICATION', '1', 'Fulfilled'), clause('COMMERCIAL', '2', 'Partial')]), bidder(2, [clause('COMMERCIAL', '2', 'Rejected')], { finalQualifyingStatus: 'DISQUALIFY' })];
  const current = rankBidders(bidders);
  const original = reference.rankBidders(bidders);
  assert.deepEqual(current, original);
  assert.deepEqual(clauseRows(current), reference.clauseRows(original));
  assert.equal(toCsv(current, clauseRows(current)), reference.toCsv(original, reference.clauseRows(original)));
});

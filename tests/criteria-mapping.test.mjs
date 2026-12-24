import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const bundle = await build({
  stdin: {
    contents: `export { useTechnicalCriteriaStore } from './src/features/tenders/services/criteria/technicalCriteria'; export { useCommercialCriteriaStore } from './src/features/tenders/services/bidders/commercialCriteriaStore'; export { useBidderScorecardStore } from './src/features/tenders/services/bidders/bidderScorecardStore'; export { useBidScoringStore } from './src/features/tenders/services/bidders/bidScoringStore'; export { clauseMarks } from './src/features/tenders/components/mapping-criteria/marking/clauseMarks'; export { saveTechnicalCriteriaMarks } from './src/features/tenders/services/criteria/technicalCriteriaMarks'; export { useFinalBidderDecisionStore } from './src/features/tenders/services/bidders/finalBidderDecisionState';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { useTechnicalCriteriaStore, useCommercialCriteriaStore, useBidderScorecardStore, useBidScoringStore, clauseMarks, saveTechnicalCriteriaMarks, useFinalBidderDecisionStore } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

test('switching bidders keeps the newest technical criteria when requests finish out of order', async () => {
  const pending = [];
  globalThis.fetch = (url) => new Promise((resolve) => pending.push({ url, resolve }));
  const first = useTechnicalCriteriaStore.getState().fetchTechnicalCriteria(1, null, true);
  const second = useTechnicalCriteriaStore.getState().fetchTechnicalCriteria(2, null, true);
  assert.deepEqual(useTechnicalCriteriaStore.getState().technicalCriteria, []);
  pending[1].resolve(Response.json({ data: { technicalCriteria: [{ technicalCriteriaId: 22 }] } }));
  await second;
  pending[0].resolve(Response.json({ data: { technicalCriteria: [{ technicalCriteriaId: 11 }] } }));
  await first;
  assert.equal(useTechnicalCriteriaStore.getState().selectedTechnicalCriteriaId, '22');
  useTechnicalCriteriaStore.getState().setSelectedTechnicalCriteriaId(23);
  assert.equal(useTechnicalCriteriaStore.getState().selectedTechnicalCriteriaId, '23');
});

test('switching bidders keeps the newest commercial criteria when requests finish out of order', async () => {
  const pending = [];
  globalThis.fetch = (url) => new Promise((resolve) => pending.push({ url, resolve }));
  const first = useCommercialCriteriaStore.getState().fetchCommercialCriteria(1, null, true);
  const second = useCommercialCriteriaStore.getState().fetchCommercialCriteria(2, null, true);
  pending[1].resolve(Response.json({ data: { commercialCriteria: [{ commercialCriteriaId: 44 }] } }));
  await second;
  pending[0].resolve(Response.json({ data: { commercialCriteria: [{ commercialCriteriaId: 33 }] } }));
  await first;
  assert.equal(useCommercialCriteriaStore.getState().selectedCommercialCriteriaId, '44');
});

test('keeps scoring and scorecard data associated with the current tender', async () => {
  const pending = [];
  globalThis.fetch = (url) => new Promise((resolve) => pending.push({ url, resolve }));
  const oldScoring = useBidScoringStore.getState().fetchScoring('1');
  const newScoring = useBidScoringStore.getState().fetchScoring('2');
  pending[1].resolve(Response.json({ data: { tenderDocumentId: 2 } }));
  await newScoring;
  pending[0].resolve(Response.json({ data: { tenderDocumentId: 1 } }));
  await oldScoring;
  assert.equal(useBidScoringStore.getState().data.tenderDocumentId, 2);
  pending.length = 0;
  const oldScorecard = useBidderScorecardStore.getState().fetchScorecard('1');
  const newScorecard = useBidderScorecardStore.getState().fetchScorecard('2');
  pending[1].resolve(Response.json({ data: { bidders: [{ vendorDocumentId: 22 }] } }));
  await newScorecard;
  pending[0].resolve(Response.json({ data: { bidders: [{ vendorDocumentId: 11 }] } }));
  await oldScorecard;
  assert.equal(useBidderScorecardStore.getState().tenderDocumentId, '2');
  assert.equal(useBidderScorecardStore.getState().bidders[0].vendorDocumentId, 22);
});

test('uses officer overrides before AI marks and totals only scored clauses', () => {
  assert.deepEqual(clauseMarks([{ maxMarks: 10, awardedMarks: 7, officerMarks: 5 }, { maxMarks: 5, awardedMarks: 3 }, { title: 'unscored' }]), { awarded: 8, outOf: 15 });
  assert.equal(clauseMarks([{ title: 'unscored' }]), null);
});

test('saves and clears a manual marks override using the reference API', async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => { requests.push({ url, options }); return Response.json({ status: true, data: {} }); };
  await saveTechnicalCriteriaMarks(8, 4, ' Evidence ', 'token');
  await saveTechnicalCriteriaMarks(8, null, '', 'token');
  assert.equal(requests[0].url, '/api/vendor/updateTechnicalCriteriaMarks?technicalCriteriaId=8&officerMarks=4&reason=Evidence');
  assert.equal(requests[1].url, '/api/vendor/updateTechnicalCriteriaMarks?technicalCriteriaId=8');
  assert.equal(requests[0].options.method, 'PUT');
});

test('does not report an unsuccessful final decision as successful', async () => {
  globalThis.fetch = async () => Response.json({ status: false, message: 'Decision rejected' });
  await assert.rejects(useFinalBidderDecisionStore.getState().updateFinalBidderDecision(3, 'DISQUALIFY', 'reason'), /Decision rejected/);
  assert.equal(useFinalBidderDecisionStore.getState().loading, false);
});

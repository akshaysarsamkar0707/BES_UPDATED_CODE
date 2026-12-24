import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const bundle = await build({
  stdin: {
    contents: `export { usePqDocumentListStore } from './src/features/tenders/services/pq-scrutiny/pqDocumentListStore'; export { usePqStatusStore } from './src/features/tenders/services/pq-scrutiny/pqStatus'; export { useViewDocumentStore } from './src/features/tenders/services/pq-scrutiny/viewDocumentStore'; export { useTokenStore } from './src/store/tokenStore'; export { scrutinyNavigationPath } from './src/features/tenders/components/pq-scrutiny/pq-scrutiny.utils';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { usePqDocumentListStore, usePqStatusStore, useViewDocumentStore, useTokenStore, scrutinyNavigationPath } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

test('loads bidder documents and preserves the selected document during refresh', async () => {
  let url;
  globalThis.fetch = async (path) => { url = path; return Response.json({ data: { documents: [{ vendorDocumentWiseCriteriaId: 1 }, { vendorDocumentWiseCriteriaId: 2 }] } }); };
  await usePqDocumentListStore.getState().fetchReadyToReviewPQScrutinyData(77);
  assert.equal(url, '/api/vendor/getReadyToReviewPQScrutinyData/77');
  assert.equal(usePqDocumentListStore.getState().selectedPqDocumentId, '1');
  usePqDocumentListStore.getState().setSelectedPqDocumentId(2);
  await usePqDocumentListStore.getState().fetchReadyToReviewPQScrutinyData(77, null, { refresh: true });
  assert.equal(usePqDocumentListStore.getState().selectedPqDocumentId, '2');
});

test('clears the previous bidder documents while switching bidders', async () => {
  let finishRequest;
  globalThis.fetch = () => new Promise((resolve) => { finishRequest = resolve; });
  const request = usePqDocumentListStore.getState().fetchReadyToReviewPQScrutinyData(88, null, { force: true });
  assert.deepEqual(usePqDocumentListStore.getState().pqDocuments, []);
  assert.equal(usePqDocumentListStore.getState().selectedPqDocumentId, null);
  finishRequest(Response.json({ data: { documents: [{ vendorDocumentWiseCriteriaId: 3 }] } }));
  await request;
  assert.equal(usePqDocumentListStore.getState().selectedPqDocumentId, '3');
});

test('keeps the current document list when a background refresh fails', async () => {
  globalThis.fetch = async () => { throw new Error('Network unavailable'); };
  await usePqDocumentListStore.getState().fetchReadyToReviewPQScrutinyData(88, null, { refresh: true });
  assert.equal(usePqDocumentListStore.getState().selectedPqDocumentId, '3');
  assert.equal(usePqDocumentListStore.getState().pqDocuments.length, 1);
});

test('persists review decisions with authenticated reference query parameters', async () => {
  let url;
  let options;
  useTokenStore.getState().setTokens('review-token', null);
  globalThis.fetch = async (path, request) => { url = path; options = request; return Response.json({ status: true }); };
  await usePqStatusStore.getState().updateManualPqScrutinyDocumentCriteria(12, 'APPROVED');
  assert.equal(url, '/api/vendor/updateManualPqScrutinyDocumentCriteria?vendorDocumentWiseCriteriaId=12&manuallyPqScrutinyStatus=APPROVED');
  assert.equal(options.method, 'PUT');
  assert.equal(options.headers.get('Authorization'), 'Bearer review-token');
  assert.equal(usePqStatusStore.getState().statusesByCriteriaId['12'], 'APPROVED');
});

test('does not save a rejected review decision', async () => {
  globalThis.fetch = async () => Response.json({ status: false, message: 'Update rejected' });
  await assert.rejects(usePqStatusStore.getState().updateManualPqScrutinyDocumentCriteria(13, 'REJECTED'), /Update rejected/);
  assert.equal(usePqStatusStore.getState().statusesByCriteriaId['13'], undefined);
  assert.equal(usePqStatusStore.getState().loadingByCriteriaId['13'], false);
});

test('loads and clears the selected PDF using the shared viewer document store', async () => {
  let url;
  globalThis.fetch = async (path) => { url = path; return new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } }); };
  await useViewDocumentStore.getState().fetchViewDocumentByVendorDocumentWiseCriteriaId(8);
  assert.equal(url, '/api/vendor/viewDocumentByVendorDocumentWiseCriteriaId?vendorDocumentWiseCriteriaId=8');
  assert.equal(useViewDocumentStore.getState().contentType, 'application/pdf');
  assert.ok(useViewDocumentStore.getState().documentUrl);
  useViewDocumentStore.getState().clearViewDocument();
  assert.equal(useViewDocumentStore.getState().documentUrl, null);
});

test('preserves the complete query string for both navigation actions', () => {
  const search = '?tenderDocumentId=144&vendorDocumentId=77&fileName=bid%20one.pdf&totalElapsed=00%3A04';
  assert.equal(scrutinyNavigationPath('/bidder-main', search), `/bidder-main${search}`);
  assert.equal(scrutinyNavigationPath('/mapping-criteria', search), `/mapping-criteria${search}`);
});

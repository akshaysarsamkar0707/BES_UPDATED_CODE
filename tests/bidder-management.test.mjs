import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  stdin: {
    contents: `export { useUploadBidderStore, getBidderUploadFileType } from './src/features/tenders/services/bidders/uploadBidder'; export { useBidderDeleteStore } from './src/features/tenders/services/bidders/bidderDeleteStore'; export { useTokenStore } from './src/store/tokenStore';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { useUploadBidderStore, getBidderUploadFileType, useBidderDeleteStore, useTokenStore } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('rejects an unsupported bidder document before making a request', async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return Response.json({}); };
  assert.equal(getBidderUploadFileType(new File(['text'], 'bid.txt')), undefined);
  await assert.rejects(useUploadBidderStore.getState().uploadBidder([new File(['text'], 'bid.txt')], 144), /PDF|ZIP/i);
  assert.equal(called, false);
});

test('deletes the selected bidder with the current bearer token', async () => {
  let capturedUrl;
  let capturedOptions;
  useTokenStore.getState().setTokens('test-token', null);
  globalThis.fetch = async (url, options) => { capturedUrl = url; capturedOptions = options; return Response.json({ status: true, message: 'Deleted' }); };
  const response = await useBidderDeleteStore.getState().deleteBidder(42);
  assert.equal(capturedUrl, '/api/vendor/deleteBidder?vendorDocumentId=42');
  assert.equal(capturedOptions.method, 'DELETE');
  assert.equal(capturedOptions.headers.get('Authorization'), 'Bearer test-token');
  assert.equal(response.message, 'Deleted');
});

test('uploads a bidder file using the tender ID and expected multipart field', async () => {
  let capturedUrl;
  let capturedOptions;
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.fetch = async (url, options) => { if (options.method === 'POST') { capturedUrl = url; capturedOptions = options; } return Response.json({ status: true }); };
  await useUploadBidderStore.getState().uploadBidder([new File(['pdf'], 'bid.pdf', { type: 'application/pdf' })], 144);
  assert.equal(capturedUrl, '/api/vendor/uploadVendor?tenderId=144');
  assert.equal(capturedOptions.method, 'POST');
  assert.equal(capturedOptions.body.get('vendorPdf').name, 'bid.pdf');
  assert.equal(useUploadBidderStore.getState().loading, false);
});

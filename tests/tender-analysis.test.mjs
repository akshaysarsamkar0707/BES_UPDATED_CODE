import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  entryPoints: ['src/features/tenders/services/tender-analysis.service.ts'],
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const service = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('loads the header and accepts the reference API processing stage spelling', async () => {
  let url;
  globalThis.fetch = async (requestUrl) => { url = requestUrl; return Response.json({ data: { tenderDocumentId: 42, biddeerProcessingStage: 2 } }); };
  const header = await service.getTenderHeader('42', new AbortController().signal);
  assert.equal(url, '/api/tender/getTenderHeader/42');
  assert.equal(header.bidderProcessingStage, 2);
});

test('loads stringified extracted data using the extracted document ID', async () => {
  let url;
  globalThis.fetch = async (requestUrl) => { url = requestUrl; return Response.json({ data: { extractedFile: '{"bid_number":"B-1"}' } }); };
  const data = await service.getTenderAnalysis('12', new AbortController().signal);
  assert.equal(url, '/api/tender/viewTendersDetailByExtractedDocumentId?extractedDocumentId=12');
  assert.equal(data.bid_number, 'B-1');
});

test('does not report a rejected update as successful', async () => {
  globalThis.fetch = async () => Response.json({ status: false, message: 'Update failed' });
  await assert.rejects(service.updateTenderAnalysis({ tendorDocumentId: 1, extractedDataId: 2, extractedFile: {} }), /Update failed/);
});

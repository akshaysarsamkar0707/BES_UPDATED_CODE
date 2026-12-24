import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  stdin: {
    contents: `export { readEventStream } from './src/features/tenders/services/bidders/uploadBidder'; export { bidderListPath, documentScrutinyPath } from './src/features/tenders/components/bid-submissions/ai-in-action/ai-in-action.utils';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { readEventStream, bidderListPath, documentScrutinyPath } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('reads split progress events and keeps the active stage for later events', async () => {
  const encoder = new TextEncoder();
  const chunks = ['event: progress\ndata: {"stage":"Data Extraction","activity":"Read', 'ing"}\n\nevent: vendorDocumentId\ndata: 42\n\nevent: upload_finished\ndata: {"status":"COMPLETED"}\n\n'];
  const response = new Response(new ReadableStream({ start(controller) { for (const chunk of chunks) controller.enqueue(encoder.encode(chunk)); controller.close(); } }));
  const events = [];
  await readEventStream(response, (event) => events.push(event), false);
  assert.equal(events[0].activity, 'Reading');
  assert.equal(events[1].vendorDocumentId, '42');
  assert.equal(events[1].stage, 'Data Extraction');
  assert.equal(events[2].uploadFinished, 'COMPLETED');
});

test('recognizes failed reconnect events without reporting completion', async () => {
  const response = new Response('event: upload_finished\ndata: {"status":"FAILED"}\n\n');
  const events = [];
  await readEventStream(response, (event) => events.push(event), false);
  assert.equal(events[0].uploadFinished, 'FAILED');
  assert.equal(events[0].completed, false);
});

test('preserves tender and document identifiers when navigating', () => {
  assert.equal(bidderListPath('14/4'), '/bidder-main?tenderDocumentId=14%2F4');
  const url = new URL(documentScrutinyPath('144', '9', 'bid & offer.pdf', '00:04'), 'http://localhost');
  assert.equal(url.pathname, '/bidder-document-scrutiny');
  assert.equal(url.searchParams.get('tenderDocumentId'), '144');
  assert.equal(url.searchParams.get('vendorDocumentId'), '9');
  assert.equal(url.searchParams.get('fileName'), 'bid & offer.pdf');
  assert.equal(url.searchParams.get('totalElapsed'), '00:04');
});

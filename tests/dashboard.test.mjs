import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  stdin: { contents: `export { dashboardService } from './src/features/dashboard/services/dashboard.service'; export { reviewPath, uploadedAnalysis, recentReviewPath, validDocumentId } from './src/features/dashboard/utils/dashboard.utils'; export { scheduleRequest } from './src/utils/scheduleRequest';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { dashboardService, reviewPath, uploadedAnalysis, recentReviewPath, validDocumentId, scheduleRequest } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('recent tender navigation omits missing IDs and rejects invalid URL values', () => {
  assert.equal(recentReviewPath(144, undefined), '/bid-review?tenderDocumentId=144');
  assert.equal(recentReviewPath(144, 23), '/bid-review?tenderDocumentId=144&extractedDocumentId=23');
  assert.equal(validDocumentId('undefined'), null);
  assert.equal(validDocumentId('null'), null);
  assert.equal(validDocumentId('23'), '23');
});

test('upload review navigation preserves nested reference tender IDs and extracted IDs', () => {
  assert.equal(reviewPath({ data: { tender_document_id: 144 }, exreactedDocumentId: 23 }), '/bid-review?tenderDocumentId=144&extractedDocumentId=23');
  assert.equal(reviewPath(null), '/bid-review');
});

test('upload handoff keeps reference extracted data for immediate review', () => {
  assert.deepEqual(uploadedAnalysis({ result: { bid_number: 'B-1' }, data: { bid_number: 'B-2' } }), { bid_number: 'B-1' });
  assert.deepEqual(uploadedAnalysis({ data: { bid_number: 'B-2' } }), { bid_number: 'B-2' });
  assert.equal(uploadedAnalysis({ result: [] }), null);
});

function stream(chunks) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({ start(controller) { chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk))); controller.close(); } }), { headers: { 'content-type': 'text/event-stream' } });
}

test('dashboard summary uses the reference endpoint', async () => {
  let captured;
  globalThis.fetch = async (url) => { captured = url; return Response.json({ data: { activeBidCount: 3 } }); };
  const result = await dashboardService.summary(new AbortController().signal);
  assert.equal(captured, '/api/tender/getTenderOverviewDashboardCount');
  assert.equal(result.data.activeBidCount, 3);
});

test('upload sends PDF parts and reads split progress and completion events', async () => {
  let options;
  globalThis.fetch = async (_url, request) => { options = request; return stream(['event: progress\ndata: {"message":"Analy', 'zing","progress":40}\n\nevent: tenderDocumentId\ndata: 42\n\nevent: completed\ndata: {"status":"COMPLETED"}\n\n']); };
  const events = [];
  const file = new File(['pdf'], 'tender.pdf', { type: 'application/pdf' });
  const result = await dashboardService.upload([file], (event) => events.push(event), new AbortController().signal);
  assert.equal(options.body.getAll('pdf').length, 1);
  assert.equal(events[0].message, 'Analyzing');
  assert.equal(events[0].progress, 40);
  assert.equal(result.tenderDocumentId, 42);
});

test('upload surfaces a stream failure', async () => {
  globalThis.fetch = async () => stream(['event: error\ndata: {"message":"Analysis failed"}\n\n']);
  await assert.rejects(dashboardService.upload([new File(['x'], 'a.pdf')], () => {}, new AbortController().signal), /Analysis failed/);
});

test('incomplete upload streams do not report success', async () => {
  globalThis.fetch = async () => stream(['event: progress\ndata: {"message":"Working"}\n\n']);
  await assert.rejects(dashboardService.upload([new File(['x'], 'a.pdf')], () => {}, new AbortController().signal), /Connection lost/);
});


test('completion events without data still finish the upload', async () => {
  globalThis.fetch = async () => stream(['event: tenderDocumentId\ndata: 42\n\nevent: completed\n\n']);
  const result = await dashboardService.upload([new File(['x'], 'a.pdf')], () => {}, new AbortController().signal);
  assert.equal(result.tenderDocumentId, 42);
});


test('effect replay starts the dashboard request only for the active setup', async () => {
  const first = new AbortController();
  const second = new AbortController();
  let calls = 0;
  scheduleRequest(first.signal, () => { calls += 1; });
  first.abort();
  scheduleRequest(second.signal, () => { calls += 1; });
  await Promise.resolve();
  assert.equal(calls, 1);
});

test('unmount before a scheduled request prevents it from starting', async () => {
  const controller = new AbortController();
  let calls = 0;
  scheduleRequest(controller.signal, () => { calls += 1; });
  controller.abort();
  await Promise.resolve();
  assert.equal(calls, 0);
});

import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  stdin: { contents: `export { getBreadcrumbItems, getBreadcrumbPath } from './src/utils/breadcrumb.utils';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, platform: 'node', format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
});
const { getBreadcrumbItems, getBreadcrumbPath } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('workflow breadcrumbs match the reference route hierarchy', () => {
  const routes = {
    '/dashboard': ['Home'],
    '/tenders': ['Home', 'Tenders'],
    '/bid-review': ['Home', 'Tenders', 'Tender Analysis'],
    '/bidder-main': ['Home', 'Tenders', 'Bidders'],
    '/ai-in-action': ['Home', 'Tenders', 'Bids', 'AI In Action'],
    '/bidder-document-scrutiny': ['Home', 'Tenders', 'Bids', 'PQ Scrutiny'],
    '/mapping-criteria': ['Home', 'Tenders', 'Bids', 'PQ Scrutiny', 'Criteria Mapping'],
    '/compare-sheet': ['Home', 'Tenders', 'Bidders', 'Compare Sheet'],
    '/commpare-sheet': ['Home', 'Tenders', 'Bidders', 'Compare Sheet'],
    '/scorecard': ['Home', 'Tenders', 'Bidders', 'Scorecard'],
  };
  for (const [path, labels] of Object.entries(routes)) {
    const items = getBreadcrumbItems(path);
    assert.deepEqual(items.map((item) => item.label), labels, path);
    for (const item of items.slice(0, -1)) assert.ok(item.path, `${path}: ${item.label}`);
  }
});

test('breadcrumb destinations retain the reference workflow identifiers', () => {
  const search = '?tenderDocumentId=144&vendorDocumentId=22&fileName=bid%20one.pdf&ignored=value';
  assert.equal(getBreadcrumbPath('/dashboard', search), '/dashboard');
  assert.equal(getBreadcrumbPath('/tenders', search), '/tenders');
  assert.equal(getBreadcrumbPath('/bidder-main', search), '/bidder-main?tenderDocumentId=144');
  assert.equal(getBreadcrumbPath('/bidder-document-scrutiny', search), '/bidder-document-scrutiny?tenderDocumentId=144&vendorDocumentId=22&fileName=bid+one.pdf');
  assert.equal(getBreadcrumbPath('/bidder-main', ''), '/bidder-main');
});

test('every parent breadcrumb resolves to its reference destination', () => {
  const paths = ['/tenders', '/bid-review', '/bidder-main', '/ai-in-action', '/bidder-document-scrutiny', '/mapping-criteria', '/compare-sheet', '/commpare-sheet', '/scorecard'];
  const search = '?tenderDocumentId=144&vendorDocumentId=22&fileName=bid%20one.pdf';
  const expected = {
    Home: '/dashboard',
    Tenders: '/tenders',
    Bids: '/bidder-main?tenderDocumentId=144',
    Bidders: '/bidder-main?tenderDocumentId=144',
    'PQ Scrutiny': '/bidder-document-scrutiny?tenderDocumentId=144&vendorDocumentId=22&fileName=bid+one.pdf',
  };
  let count = 0;
  for (const path of paths) {
    for (const item of getBreadcrumbItems(path).slice(0, -1)) {
      assert.equal(getBreadcrumbPath(item.path, search), expected[item.label], `${path}: ${item.label}`);
      count += 1;
    }
  }
  assert.equal(count, 24);
});

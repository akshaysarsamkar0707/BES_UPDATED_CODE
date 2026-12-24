# Migration progress

Reference project: `D:\BES_REACT\Bid-Evaluation-System\portal`.

The workspace did not contain an earlier `MIGRATION_PROGRESS.md` or `bidEvalution.md`. The source snapshot supplied in the current request and the reference project were used alongside `doc/reference-migration-plan.md`.

## Previous phase: tender analysis

The `/bid-review` route and reference-derived tender analysis components are present. The previous report recorded successful build, TypeScript and lint checks; browser and live backend parity were not verified. Its next action points to `/bidder-main`.

## Phase 6: bidder management

**Status: in progress; not verified or complete.**

The `/bidder-main` route and reference-derived bidder list, upload panel, bidder cards, upload stream handling, deletion, scoring summary, and required shared stores have been added. The tender header and existing token store are reused. Its AI analysis action passes the tender ID and either the active upload ID or vendor document ID. Phase 7 now provides that route; scrutiny, comparison and scorecard remain pending. No changes to phase 6 business logic were required for this handoff.

Remaining work before phase 6 can be marked complete:

- Compare the screen and every interaction with the reference in a browser, including responsive layout and accessibility.
- Verify upload validation, multipart data, streamed progress, partial failure and reload recovery with the backend.
- Verify bidder history, analysis status, scoring summary, deletion, and transitions with real API data.
- Confirm the later-phase routes and cross-screen state function as expected when those screens are implemented.
- Extend bidder regression coverage to uploads, streaming, recovery and browser interactions.

### Validation results

- `npm run build`: passed; Vite reported large bundle warnings.
- `npx tsc -b --pretty false`: passed after the final TypeScript changes.
- `npm run lint`: passed after the final TypeScript changes.
- `npm run test`: all 22 tests passed when run outside the sandbox, including checks for rejected file types, the bidder upload request and authenticated bidder deletion. The sandboxed run could not start Node test processes (`EPERM`).
- An initial concurrent TypeScript and lint run exhausted available memory. Sequential runs passed.
- Browser comparison and live backend checks have not been performed. The native file-input adaptation and reference-derived layouts need particular attention during parity checking.

Do not treat a successful build as proof of UI or backend parity.

## Phase 7: AI in Action

**Status: implemented; browser, live backend and cross-phase verification pending.**

Reference reviewed: `components/screen/bidder-main-screen/ai-in-action/AiInAction.tsx` and its CSS; bidder list and upload panel; `store/venders/uploadBidder.ts` and `bidderHistoryPage.ts`; `TenderTopInfo.tsx`; `components/config/environment/environmentUrls.ts`; reference spinner, button, `bidder-stream.svg` and `live-animation.gif`. The locally available reference project was used because `bidEvalution.md` is not present in this workspace.

The protected `/ai-in-action` route uses the existing phase 6 upload and history stores, token store, tender header, button and spinner. It displays reference stages, activity, timing, live animation and completion or failure states. When no local upload is active, it restores history and reconnects to `GET /vendor/uploadProgress/{tenderDocumentId}/{vendorDocumentId}` using the bearer token and existing stream parser. It retries dropped progress connections in accordance with the reference; initial connection is scheduled so React Strict Mode's discarded effect does not start a duplicate request. It returns to bidder management with the tender ID and, after successful completion with a vendor document ID, navigates to scrutiny with the tender ID, vendor ID and available filename and elapsed time.

Files added: `src/features/tenders/bid-review-source/components/screen/bidder-main-screen/ai-in-action/AiInAction.tsx`, `AiInAction.module.scss`, `ai-in-action.utils.ts`, `src/features/tenders/bid-review-source/assets/svg/bidder-stream.svg`, `live-animation.gif`, and `tests/ai-in-action.test.mjs`.

Files changed: `src/routes/app-routes/AppRoutes.tsx`, `src/features/tenders/bid-review-source/components/config/environment/environmentUrls.ts`, this progress file, and `doc/reference-migration-plan.md`.

Validation: TypeScript, ESLint and production build passed. All 25 tests passed outside the sandbox, including the existing 22 tests and three new tests for split streaming events, failure handling and navigation identifiers. These tests do not exercise a mounted screen or actual reconnect timing. Vite reported large JavaScript chunks; the unchanged reference GIF adds approximately 70.7 MB to the production assets and is downloaded when this screen loads.

Browser verification is pending: no browser automation tool or Playwright/Puppeteer package was available in this environment. Backend integration is pending: an unauthenticated HEAD request to the configured API base reached the host and returned HTTP 404, but no authenticated test session, tender/bidder fixture or live stream was available. Phase 8's `/bidder-document-scrutiny` route is now present, but the completion transition has not been verified end to end. Do not mark phase 6 or 7 fully complete based on compile and mocked tests.

## Phase 8: PQ document scrutiny

**Status: implemented; browser, authenticated backend and cross-phase verification pending.**

Reference reviewed: `BidderDocumentScrutiny.tsx`, `DocumentSidebar.tsx`, `DocumentOverviewPanel.tsx`, `DocumentReviewWorkspace.tsx`, `DocumentViewerPanel.tsx`, associated CSS and assets; `pqDocumentListStore.ts`, `pqStatus.ts`, `viewDocumentStore.ts`, `bidderHistoryPage.ts`, `tenderInfoStore.ts`, environment endpoints and PDF worker. The existing shared viewer was compared with the reference and differs only in its SCSS import; it was reused without modification. Its mounted controls and the tender-analysis viewer consumer have not been exercised in a browser.

The protected `/bidder-document-scrutiny` route now exposes the reference document list, search and selection, review details and decisions, and document review workspace. The workspace uses the existing PDF viewer for its reference-supported page, zoom, download and range controls. The existing Phase 6 document-list store is shared; review-status and document-fetch stores were added. GET document list, GET document preview and PUT manual status use the reference endpoints and parameters through the shared bearer-token HTTP client. A vendor switch clears the previous bidder's documents while the new request loads; background refresh errors retain the current list. Initial page requests are scheduled to avoid duplicate requests during React Strict Mode effect replay.

The entry points from Phase 6 bidder management and Phase 7 completion use the scrutiny route. Back and next navigation preserve the full current query string. `/mapping-criteria` was subsequently added in Phase 9; the transition has not been verified end to end. The approximately 70.7 MB reference GIF remains an outstanding performance concern.

Files added: `src/features/tenders/components/pq-scrutiny/` (screen, three panels, SCSS and navigation utility); `src/features/tenders/bid-review-source/store/pq-scrutiny/pqStatus.ts` and `viewDocumentStore.ts`; `src/assets/images/svg/cancel-icon.svg`, `currect-icon.svg`, `pending-icon.svg`, `manual-approved.svg`, `ai-star-icons.svg`; and `tests/pq-scrutiny.test.mjs`.

Files changed: `src/features/tenders/bid-review-source/store/pq-scrutiny/pqDocumentListStore.ts`, `src/features/tenders/bid-review-source/components/config/environment/environmentUrls.ts`, `src/routes/app-routes/AppRoutes.tsx`, `doc/reference-migration-plan.md`, and this file. The reference check and close icons are adapted to the existing Lucide dependency; their exact visual parity is unverified.

Validation: 32 regression tests passed and none failed outside the sandbox, including the previous 25 and seven tests covering list selection, vendor switching, refresh failure recovery, review success and failure, PDF document retrieval and cleanup, and navigation query preservation. These tests exercise the document store, not a mounted PDF viewer. ESLint and production build, including TypeScript checking, passed. Vite reported large JavaScript chunks.

Browser verification is pending because no browser automation tool or Playwright/Puppeteer package is available. Authenticated backend verification is pending because no authenticated test session and suitable tender/bidder/document fixture are available. Test responses are mocked; actual PDF rendering, page range highlighting, decisions, backend state persistence, direct refresh and downstream navigation require browser and backend verification. The previous Phase 6 and 7 parity checks remain pending.

## Phase 9: criteria mapping

**Status: in progress; not complete or verified.**

Reference reviewed: `MappingCateria.tsx`, `ComplianceOverviewPanel.tsx`, `CriteriaClassificationPanel.tsx`, `CriteriaTabs.tsx`, `DocumentViewerPanel.tsx`, `FinalBidderDecisionModal.tsx`, `MarkingView.tsx`, `ClauseMarkingView.tsx`, `clauseMarks.ts`, `EvidenceDocumentCard.tsx`, their styles, and their imported criteria, scoring, evidence, review and decision stores. Existing Phase 5–8 viewer, tender and bidder stores and query contracts were reviewed and reused. The available project was the source; no local `bidEvalution.md` exists.

The protected `/mapping-criteria` route now contains the reference technical and commercial tabs, criteria selection, evidence previews, manual review controls, clause and scheme marking, scoring integration and previous/next navigation. It reuses the existing shared document viewer, scoring and scorecard stores. Required reference criteria stores, evidence card, manual marks and decision store were migrated, with their original endpoint paths, payloads and token handling. The reference completion action calls `PUT /vendor/completeCriteriaReview` before returning to bidder management. Phase 8 continues to pass its existing query string to this route.

The reference `FinalBidderDecisionModal` and decision store are present, but a search of the reference source found no caller for the modal. It is therefore not reachable from the migrated page; no new trigger or decision conditions were invented. The requested qualification/disqualification UI flow remains unresolved and this phase must not be marked complete. The store's unsuccessful submission behavior is covered by a mocked regression test; that does not verify a user-facing decision flow.

To reduce cross-bidder state leakage, technical and commercial criteria clear when their bidder changes and ignore out-of-order responses. Shared scoring and scorecard fetches also ignore stale responses; scorecard figures are scoped to the current tender. Mapping's local panel state is remounted when the tender or bidder changes. These changes affect shared Phase 5 and 6 scoring consumers and require browser and live-data regression checks.

Files added: the criteria mapping panels and styles under `src/features/tenders/bid-review-source/components/screen/mapping-criteria/` (the existing `document-viewer-panel` was reused); `src/features/tenders/bid-review-source/components/comman/evidence-document-card/`; `src/features/tenders/bid-review-source/store/criteria/`; `src/features/tenders/bid-review-source/store/venders/criteriaViewStore.ts`, `commerciaDocumentStore.ts`, `passFaillStore.ts`, and `finalBidderDecisionStore.ts`; `src/assets/images/svg/flag.svg`; and `tests/criteria-mapping.test.mjs`.

Files changed: `src/routes/app-routes/AppRoutes.tsx`, `src/features/tenders/bid-review-source/components/config/environment/environmentUrls.ts`, shared `bidScoringStore.ts`, `bidderScorecardStore.ts` and `useBidScores.ts`, `doc/reference-migration-plan.md`, and this file. No new PDF viewer or scoring store was introduced.

Validation: TypeScript, ESLint and production build passed; Vite reported large chunks. All 38 regression tests passed outside the sandbox, including the prior 32 and six new tests for bidder and tender request ordering, clause totals, marks save/clear and failed decision submission. Tests use mocked responses and do not mount the mapping screen. Tab switching, evidence selection, marks validation, review controls, successful qualification, mounted viewer controls and cross-screen workflows still need browser and backend tests.

Browser comparison remains blocked by unavailable browser automation. Authenticated backend verification remains blocked by unavailable credentials and suitable tender, bidder, scoring and evidence fixtures. Live streaming, mounted PDF viewer, Lucide icon comparison, full connected workflow and the unchanged approximately 70.7 MB reference GIF remain outstanding from earlier phases. Comparison and Scorecard screens remain Phase 10 and 11 work; shared dependencies alone do not complete them.

## Phase 10: comparison sheet

**Status: implemented; browser, authenticated backend and cross-phase verification pending.**

Reference files reviewed: `CompareSheet.tsx`, `CardMarks.tsx`, `TenderStandingsPreview.tsx`, `standings.ts`, `closingSheetExport.ts`, `commpareSheetStore.ts`, `bidCloseStore.ts`, `DecisionStrip.tsx`, shared scoring hooks/types/stores, route configuration and API endpoint definitions. The existing shared score, scorecard and tender header state are reused; no new scoring store or second comparison screen was created.

Both `/compare-sheet` and `/commpare-sheet` load the same protected comparison component. The reference comparison panels, standings, scoring decision strip, price controls, close confirmation, workbook generation and navigation were migrated. Comparison data uses `GET /vendor/bidderComparisonSheet?tenderDocumentId=...`; closing uses `PUT /vendor/closedCompairBid?tenderDocumnetId=...`, retaining the reference API's parameter spelling. Tender-specific data is cleared on a new tender, stale comparison responses are ignored, and component-local filters are reset when the tender changes. Query parameters used by the reference navigation remain in the migrated handlers. Scorecard remains a Phase 11 dependency.

Phase 9 final-decision investigation: searching the entire reference `src` found `FinalBidderDecisionModal` only in its own definition and export. Its `useFinalBidderDecisionStore` consumer and `updateFinalBidderDecision` call are inside that unreferenced modal; no import, visibility state or trigger exists in the reference comparison or scorecard screens. The comparison screen's `DecisionStrip` is a separate reference-supported scoring decision flow and is migrated as such. No trigger was invented for the unreferenced modal. Phase 9 remains incomplete pending an explicit resolution of its intended entry point.

Files added: `src/features/tenders/bid-review-source/components/screen/comparison-sheet/` (`CompareSheet`, `CardMarks`, `TenderStandingsPreview`, `standings`, `closingSheetExport`, route paths and styles); `src/features/tenders/bid-review-source/components/screen/scorecard/DecisionStrip.tsx`; `src/features/tenders/bid-review-source/store/venders/commpareSheetStore.ts` and `bidCloseStore.ts`; and `tests/comparison-sheet.test.mjs`. Files modified: `src/routes/app-routes/AppRoutes.tsx`, `src/features/tenders/bid-review-source/components/config/environment/environmentUrls.ts`, `doc/reference-migration-plan.md`, and this file.

Validation: all 46 regression tests passed outside the sandbox, including eight new tests for route patterns, LCBS/QCBS rankings, ties, missing prices, manual override and qualification handling, stale tender responses, closing failure, workbook content and filename. One new test loaded the actual local reference source and compared both computed standings and generated workbook bytes for identical input; those outputs matched for that fixture. The test skips that comparison if the reference directory is absent. These are mocked and utility/store tests, not mounted screen or backend verification. ESLint and production build, including TypeScript checking, passed; Vite reported large chunks.

Browser comparison, mounted comparison and PDF controls, authenticated backend and live-stream verification remain pending because browser automation and authenticated tender/bidder fixtures are unavailable. The Phase 6 verification and Phase 9 modal entry point remain open. The Phase 7 reference GIF is unchanged at approximately 70.7 MB. No Scorecard screen was added in this phase.

## Phase 11: scorecard

**Status: implemented; browser, authenticated backend and cross-phase verification pending.**

Reviewed the reference `Scorecard.tsx` and styles, `BidScore`, `DecisionStrip`, `SchemeEditor`, `TechnicalCriteria`, mapping marking panels, `useBidScores`, `useScoring`, `scoring.ts`, `scoringTypes.ts`, scorecard/scoring stores, comparison and bidder navigation, and the reference layout print rules. The local reference project was used; `bidEvalution.md` is not present. Existing shared scoring, marking and decision components remain the single implementations.

The protected `/scorecard` route now renders the reference scorecard, including bidder ranking and selection, clause comparison, review navigation, automatic status refresh, CSV download and print action. It uses the existing scorecard and scoring stores and `GET /vendor/bidderScorecard` and `/vendor/scoring` integrations. Scorecard-local selection resets when the tender changes; existing scorecard and scoring stale-response protections remain in place. The print-specific layout class is now applied on the scorecard route. Scheme editing and the scoring decision strip are used in their existing reference screens; the reference Scorecard does not embed them.

The reference bidder list provides a Scorecard action with `tenderDocumentId`; it is now connected. Scorecard review links preserve the tender ID, vendor document ID and filename. Neither reference comparison route contains a direct Scorecard navigation handler, so no new button or navigation was invented. The comparison and scorecard screens share scoring functions and state; their mounted cross-screen behavior remains unverified.

The earlier Phase 9 final-decision finding remains unchanged: `FinalBidderDecisionModal.tsx` has no caller in the reference, including Scorecard and Comparison Sheet. Its separate decision store and modal are retained but the intended trigger requires explicit resolution. The reference scoring `DecisionStrip` is a different flow.

Files added: `src/features/tenders/bid-review-source/components/screen/scorecard/Scorecard.tsx`, `Scorecard.module.scss`, `scorecard.utils.ts`, `tests/scorecard.test.mjs`, and `doc/phase-12-verification-inventory.md`. Files changed: `src/routes/app-routes/AppRoutes.tsx`, `src/layouts/Layout.tsx`, `src/features/tenders/bid-review-source/components/screen/bidder-main-screen/bidders-list-panel/BiddersListPanel.tsx`, `src/features/tenders/bid-review-source/components/screen/scorecard/useScoring.ts`, `doc/reference-migration-plan.md`, and this file. The scoring freeze condition was factored into a shared utility without changing its rule.

Validation: TypeScript, ESLint and production build passed; Vite reported large chunks. All 53 tests passed outside the sandbox, including the previous 46 and seven new tests for route/query parameters, reference compliance scoring, unassessed and disqualified bids, CSV escaping, shared technical totals, frozen states and failed scoring decisions. A representative fixture produced the same rankings, clause rows and CSV as the actual local reference. Tests are mocked or utility/store-level; they do not mount the Scorecard or verify browser print/download, scheme editing or backend persistence.

Browser comparison is pending because browser automation was unavailable; authenticated backend verification is pending because credentials and suitable tender, bidder and scoring fixtures were unavailable. Previous Phases 1–10 parity, Phase 6 verification, Phase 9 final-decision entry, mounted mapping/comparison/PDF controls, live streaming and closing, icon comparison, full workflow and the unchanged approximately 70.7 MB GIF remain open. See [the Phase 12 inventory](doc/phase-12-verification-inventory.md) for routes, reference mappings, API paths, navigation and acceptance work. No Phase 12 end-to-end verification has been performed.

## Phase 12: verification and gap resolution

**Status: in progress. Migration acceptance is not complete.**

### 12A — source-to-target audit

Read the Phase 12 inventory and progress record, inspected reference login, tender list, upload handoff and final-decision consumers, and inventoried 216 reference `src` files in [the source map](doc/phase-12-source-map.csv). The map is a filename-based triage: 69 files had no filename candidate, and none of those counts establishes missing or unused functionality. Complete per-file usage, API and behavior review is still pending.

### 12B — corrections

- Dashboard upload handoff now recognizes the reference's nested `tender_document_id`, passes a returned extracted document ID to review, and carries the reference response's extracted data into review until an extracted-document ID is available. `tests/dashboard.test.mjs` covers the data and path helpers with mocked inputs; the mounted upload-to-review flow remains unverified.
- Auth layout panel widths and intro text size were adjusted toward the desktop reference. At mobile widths the visual scene is hidden and the grid rows and logo sizing follow the reference. Public screenshots show remaining form and icon differences; parity is not claimed.
- Registration and password reset now reject an all-whitespace new password, matching the reference's nonblank pattern. The mounted validation flow has not been browser-tested.
- Removed three diagnostic console statements from bidder upload/history code; user-facing errors remain handled.
- Final-decision investigation again found no reference modal caller. The user chose to keep the reference behavior and record this limitation, rather than define a new trigger.

### 12C — architecture review

`npm ls --depth=0` succeeded. A source search found one shared `DocumentViewerPanel` used by tender analysis, PQ scrutiny and criteria mapping, and no mock-auth switch in `src`. This is not a complete dependency-cycle, security, memory or architecture audit.

### 12D — browser verification

Chrome was available and both local applications were started with the reference cache redirected into the updated workspace. Headless screenshots at 1440×900 covered login, registration and recovery; device-emulated 390×844 screenshots covered login. They showed remaining form sizing, labels, icons and reference remember-me differences. On both applications, the password visibility control responded, registration and recovery pages rendered, and unauthenticated Scorecard navigation redirected to login. These checks do not prove interactive parity, mounted PDF controls or authenticated routes. The screenshot directory is no longer present; visual evidence needs to be captured again for review.

### 12E and 12F — backend and workflows

The user supplied an account for read-only checks. Initially both apps' login attempts failed to reach the dashboard and the backend preflight timed out. After the network became reachable, a preflight returned HTTP 200, but browser diagnostics showed HTTP 500 from the login POST in both applications. The updated development API setting matches the reference fallback; no reference `.env.local` override was found. The backend login error must be resolved before authenticated verification; no conclusion about credential validity can be drawn. No upload, deletion, scoring decision, closing or other data-changing request was made. Real end-to-end, live streaming, PDF, save and persistence checks remain blocked.

### 12G — production readiness

The reference GIF remains unchanged at 70,747,130 bytes and is imported by the lazy AI in Action screen. It is not required to load public auth routes, but a first visit to that screen can require a large transfer; caching behavior and real network performance remain unmeasured. The production build reports large JavaScript chunks. No compression or visual modification was applied.

### 12H — acceptance

Not accepted. The latest `npm run test` passed 55 tests with none failed or skipped outside the sandbox; `npm run lint` and `npm run build` (including TypeScript) also passed. These tests do not exercise mounted upload handoff or password validation. Browser comparisons cover only public entry screens and a protected redirect; full source audit, missing-feature resolution, mounted PDF tests, authenticated backend and end-to-end verification remain open. See [the current verification report](doc/phase-12-final-verification-report.md) for the partial evidence and blockers.
# Tender feature organization follow-up

The former `src/features/tenders/bid-review-source` files were reorganized into the tender feature's `pages`, `components`, `store`, `config`, and `utils` folders. Screen routes and regression test imports were updated. Several component prop types were moved to `src/features/tenders/types`; other inline types still require organization. This is a structural change and does not establish browser or backend parity. ESLint, the regression suite, and a production build passed during this reorganization; authenticated workflow verification remains pending.


import { BASEURL } from '@/config/environment';
import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "@/assets/fonts/primeicons/primeicons.css";

import type { EvidenceDocument } from "../../components/shared/evidence-document-card/EvidenceDocumentCard";
import { useTokenStore } from '@/store/tokenStore';
import { showSonnerToastMassage } from "../../components/shared/sonner-toast-massage/toastMassageService";
import {
  useTechnicalCriteriaStore,
  type TechnicalCriteriaDocument,
} from "../../services/criteria/technicalCriteria";
import { useBidderHistoryStore } from "../../services/bidders/bidderHistoryStore";
import { useCommercialCriteriaStore } from "../../services/bidders/commercialCriteriaStore";
import { useCriteriaViewStore } from "../../services/bidders/criteriaViewStore";
import ComplianceOverviewPanel from "../../components/mapping-criteria/compliance-overview-panel/ComplianceOverviewPanel";
import CriteriaClassificationPanel from "../../components/mapping-criteria/criteria-classification-panel/CriteriaClassificationPanel";
import DocumentViewerPanel from "../../components/mapping-criteria/document-viewer-panel/DocumentViewerPanel";
import styles from "./CriteriaMapping.module.scss";
import BidScore from "../../components/scorecard/BidScore";
import { useBidScores } from "../../components/scorecard/useBidScores";
import { useScoring } from "../../components/scorecard/useScoring";
import { methods } from "../../components/scorecard/scoringTypes";
import type { CriteriaViewTab } from "../../components/mapping-criteria/criteria-classification-panel/CriteriaTabs";
import { MarkingList, MarkingPanel } from "../../components/mapping-criteria/marking/MarkingView";
import { ClauseMarkingList, ClauseMarkingPanel } from "../../components/mapping-criteria/marking/ClauseMarkingView";
import { clauseMarks } from "../../components/mapping-criteria/marking/clauseMarks";

const getText = (
  record: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = ""
) => {
  if (!record) return fallback;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }

  return fallback;
};

const CriteriaMappingContent = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accessToken = useTokenStore((state) => state.accessToken);
  const documentUrl = useCriteriaViewStore((state) => state.documentUrl);
  const contentType = useCriteriaViewStore((state) => state.contentType);
  const documentLoading = useCriteriaViewStore((state) => state.loading);
  const documentError = useCriteriaViewStore((state) => state.error);
  const fetchCriteriaViewByFilePath = useCriteriaViewStore(
    (state) => state.fetchCriteriaViewByFilePath
  );
  const clearCriteriaView = useCriteriaViewStore(
    (state) => state.clearCriteriaView
  );
  const clearCriteriaPreviews = useCriteriaViewStore(
    (state) => state.clearCriteriaPreviews
  );
  const fetchTechnicalCriteria = useTechnicalCriteriaStore(
    (state) => state.fetchTechnicalCriteria
  );
  const fetchCommercialCriteria = useCommercialCriteriaStore(
    (state) => state.fetchCommercialCriteria
  );
  const uploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.uploadedBiddersSummary
  );
  const historyTenderId = useBidderHistoryStore((state) => state.lastFetchedTenderDocumentId);
  const fetchUploadedBiddersSummary = useBidderHistoryStore(
    (state) => state.fetchUploadedBiddersSummary
  );
  // An officer's decision on a clause changes these stores, so fetch the score again.
  const technicalCriteria = useTechnicalCriteriaStore((state) => state);
  const commercialCriteria = useCommercialCriteriaStore((state) => state);
  const figuresFor = useBidScores(
    searchParams.get("tenderDocumentId"),
    accessToken,
    `${JSON.stringify(technicalCriteria)}|${JSON.stringify(commercialCriteria)}`
  );
  const [selectedDocument, setSelectedDocument] =
    useState<EvidenceDocument | null>(null);
  // Null until the officer picks a tab; until then the stage of the work decides.
  const [chosenTab, setChosenTab] = useState<CriteriaViewTab | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [factPage, setFactPage] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const currentSearch = location.search;
  const tenderDocumentId = searchParams.get("tenderDocumentId");
  const vendorDocumentId = searchParams.get("vendorDocumentId");
  const routeFileName = searchParams.get("fileName")?.trim() ?? "";
  useLayoutEffect(() => {
    const technical = useTechnicalCriteriaStore.getState();
    const commercial = useCommercialCriteriaStore.getState();
    if (technical.lastFetchedVendorDocumentId !== vendorDocumentId) technical.resetTechnicalCriteria();
    if (commercial.lastFetchedVendorDocumentId !== vendorDocumentId) commercial.resetCommercialCriteria();
  }, [vendorDocumentId]);
  const activeBidder = historyTenderId === tenderDocumentId ? uploadedBiddersSummary.find((bidder) => {
    const bidderRecord = bidder as Record<string, unknown>;
    const bidderVendorDocumentId =
      bidderRecord.vendorDocumentId ??
      bidderRecord.vendorId ??
      bidderRecord.bidderId ??
      bidderRecord.id;

    return String(bidderVendorDocumentId) === vendorDocumentId;
  }) as Record<string, unknown> | undefined : undefined;
  const decisionBidderName =
    getText(
      activeBidder,
      ["vendorCompanyName", "companyName", "vendorName", "bidderName", "name"],
      ""
    ) ||
    routeFileName ||
    "Bidder";
  const scoring = useScoring(searchParams.get("tenderDocumentId"));
  const scheme = scoring.data?.scheme;
  const marked = scoring.data?.bidders.find(
    (bidder) => String(bidder.vendorDocumentId) === vendorDocumentId
  );
  const stage = scoring.data?.stage;
  const marks = stage === "TECHNICAL" || stage === "PRICE" ? marked?.marks : undefined;
  const usesMarks = !scheme?.method || methods[scheme.method].usesMarks;
  const activeTab: CriteriaViewTab =
    chosenTab ??
    (searchParams.get("tab") === "commercial" ? "commercial" : "marking");
  // A bid is marked only against a locked scheme with marks. Until then the Technical
  // tab shows the bid's technical clauses in the same layout.
  const markable =
    usesMarks && Boolean(scheme?.criteria.length) && (stage === "TECHNICAL" || stage === "PRICE");
  const scoringSettled = Boolean(scoring.data || scoring.error) && !scoring.running;
  const clauses = activeTab === "marking" && scoringSettled && !markable;
  const marking = activeTab === "marking" && !clauses;
  // Without a locked scheme, the marks the extraction gave the bid's technical clauses.
  const figures = figuresFor(vendorDocumentId);
  const extractedMarks = markable ? null : clauseMarks(technicalCriteria.technicalCriteria);
  const shownFigures =
    figures && !figures.technical && extractedMarks
      ? {
          ...figures,
          technical: {
            marks: extractedMarks.awarded,
            outOf: extractedMarks.outOf,
            minimum: null,
            passed: null,
            complete: true,
          },
        }
      : figures;
  const schemeNote = !scheme
    ? "Marks appear once the marking scheme is read and locked in Tender Analysis."
    : !usesMarks
      ? `This tender is not marked (method: ${scheme.method}).`
      : scheme.criteria.length
        ? "Marks appear once the marking scheme is locked in Tender Analysis."
        : "The marking scheme has no criteria with marks.";
  const criterionKey = usesMarks
    ? (scheme?.criteria.find((criterion) => criterion.key === selectedKey)?.key ??
      marks?.find((mark) => mark.status === "REVIEW")?.key ??
      scheme?.criteria[0]?.key ??
      null)
    : null;
  const bidPath = getText(activeBidder, ["filePath"]).trim() || marked?.filePath || "";
  const handleTabChange = (tab: CriteriaViewTab) => {
    if (tab === activeTab) return;
    setChosenTab(tab);
    // Each side picks its own document again.
    setSelectedDocument(null);
    clearCriteriaView();
  };

  // The technical view always shows the bid itself.
  useEffect(() => {
    if (!marking || !bidPath) return;

    fetchCriteriaViewByFilePath(bidPath, accessToken);
    return clearCriteriaView;
  }, [accessToken, bidPath, clearCriteriaView, fetchCriteriaViewByFilePath, marking]);

  const handlePreviousClick = () => {
    navigate(`/bidder-document-scrutiny${currentSearch}`);
  };

  const handleNextClick = async () => {
    if (finishing) return;
    if (!vendorDocumentId) {
      showSonnerToastMassage("error", "Bid not found");
      return;
    }
    setFinishing(true);
    try {
      const params = new URLSearchParams({ vendorDocumentId });
      const response = await fetch(`${BASEURL}${API_ENDPOINTS.bidders.completeCriteriaReview}?${params}`, {
        method: "PUT",
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      const result = await response.json() as { status?: boolean; message?: string };
      if (!response.ok || result.status === false) {
        throw new Error(result.message || "Could not complete the review");
      }
      if (tenderDocumentId) await fetchUploadedBiddersSummary(tenderDocumentId, accessToken, true);
      showSonnerToastMassage("success", "Criteria review completed");
      navigate(`/bidder-main${currentSearch}`);
    } catch (error) {
      showSonnerToastMassage("error", error instanceof Error ? error.message : "Could not complete the review");
    } finally {
      setFinishing(false);
    }
  };

  const handleDocumentClear = useCallback(() => {
    setSelectedDocument(null);
    clearCriteriaView();
  }, [clearCriteriaView]);

  const handleDocumentSelect = useCallback(
    (document: EvidenceDocument) => {
      setSelectedDocument(document);

      if (document.filePath) {
        fetchCriteriaViewByFilePath(document.filePath, accessToken);
        return;
      }

      clearCriteriaView();
    },
    [accessToken, clearCriteriaView, fetchCriteriaViewByFilePath]
  );

  const handleClauseDocument = useCallback(
    (document: TechnicalCriteriaDocument | null) => {
      const filePath = document?.extractedDocumentPaths ?? "";
      if (!document || !filePath) {
        handleDocumentClear();
        return;
      }

      handleDocumentSelect({
        id: document.technicalCriteriaWiseDocumentId ?? filePath,
        name: document.extractedDocumentName || document.documentName || "Document",
        filePath,
        status: null,
      });
    },
    [handleDocumentClear, handleDocumentSelect]
  );

  useEffect(() => {
    return () => {
      clearCriteriaView();
      clearCriteriaPreviews();
    };
  }, [clearCriteriaPreviews, clearCriteriaView]);

  useEffect(() => {
    if (tenderDocumentId) {
      fetchUploadedBiddersSummary(tenderDocumentId, accessToken, true);
    }

    if (vendorDocumentId) {
      fetchTechnicalCriteria(vendorDocumentId, accessToken, true);
      fetchCommercialCriteria(vendorDocumentId, accessToken, true);
    }
  }, [
    accessToken,
    fetchCommercialCriteria,
    fetchTechnicalCriteria,
    fetchUploadedBiddersSummary,
    tenderDocumentId,
    vendorDocumentId,
  ]);

  return (
    <section className={styles.mappingCriteriaPage} aria-label="Criteria mapping">
      <div className={styles.scoreBar}>
        <strong>{decisionBidderName}</strong>
        <BidScore figures={shownFigures} marksOnly />
      </div>

      <div className={styles.mappingCriteriaGrid}>
        {marking ? (
          <MarkingList
            scoring={scoring}
            bidderName={decisionBidderName}
            bidder={marked}
            selectedKey={criterionKey}
            onSelect={(key) => {
              setSelectedKey(key);
              setFactPage(
                marks?.find((mark) => mark.key === key)?.facts.find((f) => f.page)?.page ??
                  null
              );
            }}
            onTabChange={handleTabChange}
          />
        ) : clauses ? (
          <ClauseMarkingList
            bidderName={decisionBidderName}
            schemeNote={schemeNote}
            onTabChange={handleTabChange}
          />
        ) : (
          <CriteriaClassificationPanel
            source="commercial"
            onTabChange={handleTabChange}
          />
        )}

        <DocumentViewerPanel
          documentUrl={documentUrl ?? ""}
          documentName={
            marking
              ? getText(activeBidder, ["fileName"], routeFileName || "Bid submission")
              : (selectedDocument?.name ?? "Document")
          }
          contentType={contentType || (marking ? "" : selectedDocument?.contentType) || ""}
          loading={documentLoading}
          error={documentError}
          initialPage={marking ? (factPage ?? 1) : undefined}
        />

        {marking ? (
          <MarkingPanel
            scoring={scoring}
            bidder={marked}
            selectedKey={criterionKey}
            onShowPage={setFactPage}
          />
        ) : clauses ? (
          <ClauseMarkingPanel
            selectedFilePath={selectedDocument?.filePath ?? null}
            onShowDocument={handleClauseDocument}
          />
        ) : (
          <ComplianceOverviewPanel
            activeCriteriaTab="commercial"
            selectedDocumentId={selectedDocument?.id ?? null}
            onDocumentSelect={handleDocumentSelect}
            onDocumentClear={handleDocumentClear}
          />
        )}
      </div>

      <footer className={styles.bottomNavigation}>
        <button
          className={styles.previousStepButton}
          type="button"
          onClick={handlePreviousClick}
        >
          <span>Previous</span>
          <strong>PQ Scrutiny</strong>
        </button>
        <button
          className={styles.nextStepButton}
          type="button"
          disabled={finishing}
          onClick={handleNextClick}
        >
          <span>Next</span>
          <strong>{finishing ? "Saving…" : "Finish Review & Return to Bidders"}</strong>
        </button>
        <button
          className={styles.arrowButton}
          type="button"
          disabled={finishing}
          aria-label="Finish review and return to bidders"
          onClick={handleNextClick}
        >
          <i className="pi pi-arrow-right" aria-hidden="true" />
        </button>
      </footer>

    </section>
  );
};

const CriteriaMapping = () => {
  const [params] = useSearchParams();
  const key = `${params.get('tenderDocumentId') ?? ''}:${params.get('vendorDocumentId') ?? ''}`;
  return <CriteriaMappingContent key={key} />;
};

export default CriteriaMapping;

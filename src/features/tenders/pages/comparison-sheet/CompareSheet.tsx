import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "@/assets/fonts/primeicons/primeicons.css";
import { scheduleRequest } from '@/utils/scheduleRequest';

import styles from "./CompareSheet.module.scss";
import BidScore from "../../components/scorecard/BidScore";
import { useBidScores } from "../../components/scorecard/useBidScores";
import TenderTopInfo from "../../components/tender-analysis/tender-top-info/TenderTopInfo";
import AppButton from "../../components/shared/appbutton/AppButton";
import Modal from "../../components/shared/modal/Modal";
import { showSonnerToastMassage } from "../../components/shared/sonner-toast-massage/toastMassageService";
import flagIcon from "@/assets/images/svg/flag.svg";
import { useTokenStore } from '@/store/tokenStore';
import { useTenderInfoStore } from "../../services/tender/tenderInfoStore";
import { useBidCloseStore } from "../../services/bidders/bidCloseStore";
import {
  type BidderComparison,
  type BidderComparisonCriteria,
  type BidderComparisonDocument,
  useCommpareSheetStore,
} from "../../services/bidders/comparisonSheetStore";
import CardMarks from "../../components/comparison-sheet/CardMarks";
import TenderStandingsPreview from "../../components/comparison-sheet/TenderStandingsPreview";
import { computeStandings, useEvaluationScheme } from "../../components/comparison-sheet/standings";
import { downloadClosingSheet } from "../../components/comparison-sheet/closingSheetExport";
import DecisionStrip from "../../components/scorecard/DecisionStrip";
import { useScoring } from "../../components/scorecard/useScoring";
import { bidderLabel } from "../../components/scorecard/scoringTypes";

type CriteriaTab = "technical" | "commercial";
type BidderTab = "documents" | "marks" | CriteriaTab;
type StatusKind = "approved" | "rejected" | "pending" | "partial";

const approvalRanges = [
  { minPercent: 80, maxPercent: 100, color: "green" },
  { minPercent: 60, maxPercent: 79, color: "blue" },
  { minPercent: 50, maxPercent: 59, color: "orange" },
  { minPercent: 0, maxPercent: 49, color: "red" },
];

const bidderTabs: { value: BidderTab; label: string }[] = [
  { value: "documents", label: "PQ" },
  { value: "marks", label: "Technical" },
  { value: "commercial", label: "Commercial" },
];

interface BidderComparisonView {
  bidder: BidderComparison;
  bidderId: string;
  activeTab: BidderTab;
  criteria: BidderComparisonCriteria[];
  filteredCriteria: BidderComparisonCriteria[];
  filteredDocuments: BidderComparisonDocument[];
  searchTerm: string;
  activeTotal: number;
  totalApproved: number;
  totalCriteria: number;
  approvedPercent: number;
  bidderStatus: StatusKind;
}

const getStatusKind = (status?: string | null): StatusKind => {
  const normalizedStatus = (status ?? "").toLowerCase();

  if (
    normalizedStatus.includes("partial") ||
    normalizedStatus.includes("flag")
  ) {
    return "partial";
  }

  if (
    normalizedStatus.includes("reject") ||
    normalizedStatus.includes("fail") ||
    normalizedStatus.includes("disqualify") ||
    normalizedStatus.includes("not approved") ||
    normalizedStatus.includes("not fulfilled")
  ) {
    return "rejected";
  }

  if (
    normalizedStatus.includes("approve") ||
    normalizedStatus.includes("qualify") ||
    normalizedStatus.includes("pass") ||
    normalizedStatus.includes("fulfilled")
  ) {
    return "approved";
  }

  return "pending";
};

const getAiStatusKind = (aiResult?: string | null) => getStatusKind(aiResult);

const formatBidderName = (fileName?: string | null) => {
  if (!fileName) return "Bidder";

  return fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
};

const getBidderDisplayName = (bidder: BidderComparison) =>
  bidder.vendorCompanyName?.trim() || formatBidderName(bidder.fileName);

const getCriteriaSearchText = (criteria: BidderComparisonCriteria) =>
  [
    criteria.clauseNo,
    criteria.title,
    criteria.aiResult,
    criteria.manuallyPqScrutinyStatus,
    criteria.qualifiedBy,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const getCriteriaId = (criteria: BidderComparisonCriteria, index: number) =>
  criteria.prequalificationCriteriaId ??
  criteria.technicalCriteriaId ??
  criteria.commercialCriteriaId ??
  `${criteria.clauseNo ?? "criteria"}-${index}`;

const getPercent = (approved: number, total: number) =>
  total > 0 ? Math.round((approved / total) * 100) : 0;

const getBidderApprovedSummary = (bidder: BidderComparison) => {
  const technical = bidder.prequalification;
  const commercial = bidder.commercial;

  return {
    approved: (technical?.approved ?? 0) + (commercial?.approved ?? 0),
    total:
      (technical?.total ?? technical?.criteria?.length ?? 0) +
      (commercial?.total ?? commercial?.criteria?.length ?? 0),
  };
};

const getFinalDecisionText = (status?: string | null) =>
  getStatusKind(status) === "rejected" ? "Disqualified" : getStatusKind(status) === "approved" ? "Qualified" : "Not decided";

const CompareSheetContent = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenderDocumentId = searchParams.get("tenderDocumentId");
  const accessToken = useTokenStore((state) => state.accessToken);
  const tenderHeader = useTenderInfoStore((state) => state.tenderHeader);
  const fetchTenderHeader = useTenderInfoStore((state) => state.fetchTenderHeader);
  const comparisonSheet = useCommpareSheetStore(
    (state) => state.tenderDocumentId === tenderDocumentId ? state.comparisonSheet : null
  );
  const loading = useCommpareSheetStore((state) => state.loading);
  const error = useCommpareSheetStore((state) => state.error);
  const getBidderComparisonSheet = useCommpareSheetStore(
    (state) => state.getBidderComparisonSheet
  );
  const closeTenderLoading = useBidCloseStore((state) => state.loading);
  const closeCompairBid = useBidCloseStore((state) => state.closeCompairBid);
  const figuresFor = useBidScores(tenderDocumentId, accessToken);
  const scoring = useScoring(tenderDocumentId);
  const tenderNumber = String(tenderHeader?.tenderDocumentId) === tenderDocumentId && tenderHeader?.bidNumber
    ? String(tenderHeader.bidNumber)
    : "Tender number not available";
  const [tabsByBidderId, setTabsByBidderId] = useState<Record<string, BidderTab>>(
    {}
  );
  const [searchByBidderId, setSearchByBidderId] = useState<
    Record<string, string>
  >({});
  const [showCloseTenderConfirmation, setShowCloseTenderConfirmation] =
    useState(false);
  const [commentBidder, setCommentBidder] = useState<BidderComparison | null>(
    null
  );
  const [closeTenderRefreshKey, setCloseTenderRefreshKey] = useState(0);
  const bidders = useMemo(
    () => comparisonSheet?.bidders?.filter(Boolean) ?? [],
    [comparisonSheet?.bidders]
  );
  const schemeState = useEvaluationScheme(tenderDocumentId, accessToken);
  const standings = useMemo(
    () => computeStandings(bidders, schemeState?.scheme, scoring.data?.scheme?.relativeTechnical === true),
    [bidders, schemeState?.scheme, scoring.data?.scheme?.relativeTechnical]
  );
  const standingById = useMemo(
    () => new Map(standings.rows.map((row) => [row.id, row])),
    [standings]
  );
  const bidderGroups = useMemo(() => {
    const bidderViews = bidders.map<BidderComparisonView>((bidder, bidderIndex) => {
      const bidderId = String(
        bidder.vendorDocumentId ?? bidder.fileName ?? bidderIndex
      );
      const activeTab = tabsByBidderId[bidderId] ?? "documents";
      const searchTerm = searchByBidderId[bidderId]?.trim().toLowerCase() ?? "";
      const activeGroup =
        activeTab === "documents" || activeTab === "marks" ? null : bidder[activeTab];
      const documents = Array.isArray(bidder.vendorPqDocumnetList)
        ? bidder.vendorPqDocumnetList
        : [];
      const filteredDocuments = documents.flatMap((document) => {
        const entry = typeof document === "string"
          ? { documentName: document }
          : document;
        const name = entry?.documentName;

        return entry && typeof name === "string" && name.trim() &&
          name.toLowerCase().includes(searchTerm)
          ? [entry]
          : [];
      });
      const criteria = activeGroup?.criteria ?? [];
      const filteredCriteria = searchTerm
        ? criteria.filter((item) =>
            getCriteriaSearchText(item).includes(searchTerm)
          )
        : criteria;
      const activeTotal = activeGroup?.total ?? criteria.length;
      const { approved: totalApproved, total: totalCriteria } =
        getBidderApprovedSummary(bidder);
      const bidderStatus = getStatusKind(bidder.finalQualifyingStatus);
      return {
        bidder,
        bidderId,
        activeTab,
        criteria,
        filteredCriteria,
        filteredDocuments,
        searchTerm,
        activeTotal,
        totalApproved,
        totalCriteria,
        approvedPercent: getPercent(totalApproved, totalCriteria),
        bidderStatus,
      };
    });

    const rankedMethod = scoring.data?.scheme?.method;
    const scored = scoring.data?.bidders ?? [];
    if ((rankedMethod === "LCBS" || rankedMethod === "QCBS") && scored.some((bidder) => bidder.position != null)) {
      const rankOf = (id: string) => scored.find((bidder) => String(bidder.vendorDocumentId) === id)?.position ?? Number.MAX_SAFE_INTEGER;
      bidderViews.sort((first, second) => rankOf(first.bidderId) - rankOf(second.bidderId));
      return [{ minPercent: 0, maxPercent: 100, color: "", bidders: bidderViews }];
    }

    // Ranked by the tender's evaluation scheme: cards follow the standings order.
    if (standings.rows.some((row) => row.rank != null)) {
      const order = new Map(standings.rows.map((row, position) => [row.id, position]));
      const placeOf = (view: BidderComparisonView) =>
        order.get(String(view.bidder.vendorDocumentId)) ?? Number.MAX_SAFE_INTEGER;
      bidderViews.sort((first, second) => placeOf(first) - placeOf(second));
      return [{ minPercent: 0, maxPercent: 100, color: "", bidders: bidderViews }];
    }

    bidderViews.sort((first, second) => second.approvedPercent - first.approvedPercent);

    return approvalRanges
      .map((range) => ({
        ...range,
        bidders: bidderViews.filter(
          ({ approvedPercent }) =>
            approvedPercent >= range.minPercent && approvedPercent <= range.maxPercent
        ),
      }))
      .filter((group) => group.bidders.length > 0);
  }, [bidders, searchByBidderId, tabsByBidderId, scoring.data, standings]);

  // Green outline for the selected bidder, green for bidders above the technical gate,
  // grey for the other qualified ones, red for disqualified or below the gate.
  const cardState = (vendorDocumentId: unknown, status: StatusKind) => {
    const chosen = scoring.data?.decision?.officerPick;
    const marked = scoring.data?.bidders.find(
      (b) => b.vendorDocumentId === Number(vendorDocumentId)
    );
    const gate = standingById.get(String(vendorDocumentId))?.gate;

    if (chosen != null && chosen === Number(vendorDocumentId)) return styles.selectedCard;
    if (status === "rejected" || marked?.passed === false || gate === "Below gate" || gate === "Failed PQ") {
      return styles.rejectedCard;
    }
    if (marked?.passed === true || gate === "Qualified") return styles.metGateCard;
    if (marked?.decision === "QUALIFY") return styles.qualifiedCard;
    return "";
  };

  const handleFinalised = async () => {
    if (!tenderDocumentId) return;

    try {
      await closeCompairBid(tenderDocumentId, accessToken);
      showSonnerToastMassage("success", "Decision finalised and tender closed");
      setCloseTenderRefreshKey((key) => key + 1);
    } catch (error) {
      showSonnerToastMassage(
        "error",
        `Decision finalised, but the tender could not be closed: ${
          error instanceof Error ? error.message : "try Close"
        }`
      );
    }
  };

  const handleTabChange = (bidderId: string, tab: BidderTab) => {
    setTabsByBidderId((state) => ({ ...state, [bidderId]: tab }));
  };

  const handleSearchChange = (bidderId: string, value: string) => {
    setSearchByBidderId((state) => ({ ...state, [bidderId]: value }));
  };

  const handleDownloadExcel = () => {
    if (!bidders.length) {
      showSonnerToastMassage(
        "info",
        "No comparison data available to download"
      );
      return;
    }

    const decision = scoring.data?.decision;
    const picked = scoring.data?.bidders.find((b) => b.vendorDocumentId === decision?.officerPick);
    const finalisedOn = decision?.finalisedDate
      ? new Date(decision.finalisedDate).toLocaleString("en-IN")
      : "";

    downloadClosingSheet({
      bidders,
      standings,
      tenderTitle: String(tenderHeader?.buyerOrganisation ?? ""),
      tenderReference: tenderHeader?.bidNumber ? String(tenderHeader.bidNumber) : String(tenderDocumentId ?? ""),
      tieRule: schemeState?.scheme?.tie_breaking_rule ?? "",
      officerSelected: picked ? bidderLabel(picked) : "",
      officerReason: decision?.reason ?? "",
      finalised: [decision?.finalisedBy, finalisedOn].filter(Boolean).join(" / "),
    });
    showSonnerToastMassage("success", "Comparison sheet downloaded");
  };

  const handleConfirmCloseTender = async () => {
    if (!tenderDocumentId) {
      showSonnerToastMassage("error", "Tender document id not found");
      return;
    }

    try {
      const result = await closeCompairBid(tenderDocumentId, accessToken);

      showSonnerToastMassage(
        "success",
        result.message ?? "Bid closed successfully"
      );
      setShowCloseTenderConfirmation(false);
      setCloseTenderRefreshKey((key) => key + 1);
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error ? error.message : "Failed to close bid"
      );
    }
  };

  useEffect(() => {
    if (!tenderDocumentId) return;

    const controller = new AbortController();
    scheduleRequest(controller.signal, () => { void getBidderComparisonSheet(tenderDocumentId, accessToken); });
    return () => controller.abort();
  }, [accessToken, getBidderComparisonSheet, tenderDocumentId]);

  useEffect(() => {
    if (!tenderDocumentId || closeTenderRefreshKey === 0) return;

    fetchTenderHeader(tenderDocumentId, accessToken);
  }, [accessToken, closeTenderRefreshKey, fetchTenderHeader, tenderDocumentId]);

  return (
    <section className={styles.compareSheetPage} aria-label="Compare sheet">
      <TenderTopInfo className={styles.tenderInfo} />

      <header className={styles.sheetHeader}>
        <div>
          <h1>Closing Bidder Comparison Sheet</h1>
          <p>
            Compare bid submissions based on PQ scrutiny results, document
            compliance and technical criteria.
          </p>
        </div>

        <div className={styles.headerActions}>
          <AppButton
            type="button"
            label="Excel Download"
            icon={<i className="pi pi-download" aria-hidden="true" />}
            iconPos="left"
            className={styles.downloadButton}
            disabled={loading || !bidders.length}
            onClick={handleDownloadExcel}
          />
          <AppButton
            type="button"
            label="Close"
            className={styles.closeButton}
            onClick={() => setShowCloseTenderConfirmation(true)}
          />
        </div>
      </header>

      {tenderDocumentId && (
        <DecisionStrip
          tenderDocumentId={tenderDocumentId}
          onFinalised={handleFinalised}
          fallback={<TenderStandingsPreview standings={standings} schemeState={schemeState} />}
        />
      )}

      <div className={styles.sheetBody}>
        {loading ? (
          <div className={styles.stateBlock}>Loading comparison sheet...</div>
        ) : error ? (
          <div className={styles.stateBlock}>{error}</div>
        ) : bidders.length ? (
          <div className={styles.comparisonScroller}>
            <div className={styles.bidderRail}>
              {bidderGroups.map((group) => (
                <section
                  className={`${styles.percentGroup} ${styles[group.color]}`}
                  key={group.minPercent}
                  style={
                    {
                      "--group-card-count": group.bidders.length,
                    } as CSSProperties
                  }
                >
                  <div className={styles.percentGroupCards}>
                    {group.bidders.map(
                      ({
                        bidder,
                        bidderId,
                        activeTab,
                        criteria,
                        filteredCriteria,
                        filteredDocuments,
                        searchTerm,
                        activeTotal,
                        totalApproved,
                        totalCriteria,
                        bidderStatus,
                      }) => (
                        <article
                          className={`${styles.bidderCard} ${
                            cardState(bidder.vendorDocumentId, bidderStatus)
                          }`}
                          key={bidderId}
                        >
                  <header className={styles.bidderCardHeader}>
                    <div>
                      <h2 title={getBidderDisplayName(bidder)}>
                        {getBidderDisplayName(bidder)}
                      </h2>
                      <span>{tenderNumber}</span>
                    </div>
                    <strong className={styles.scoreBadge}>
                      {totalApproved}/{totalCriteria || 0}
                      <small>
                        {bidderStatus === "rejected" ? "Rejected" : bidderStatus === "approved" ? "Approved" : "Pending decision"}
                      </small>
                    </strong>
                  </header>

                  <div className={styles.marksRow}>
                    <BidScore figures={(() => {
                      const figures = figuresFor(bidder.vendorDocumentId);
                      const clauses = bidder.technical?.criteria?.filter((clause) => typeof clause.maxMarks === "number") ?? [];
                      if (!figures || figures.technical || figures.schemeLocked || !clauses.length) return figures;
                      return { ...figures, technical: {
                        marks: Math.round(clauses.reduce((sum, clause) => sum + (clause.officerMarks ?? clause.awardedMarks ?? 0), 0) * 100) / 100,
                        outOf: Math.round(clauses.reduce((sum, clause) => sum + (clause.maxMarks ?? 0), 0) * 100) / 100,
                        minimum: null, passed: null, complete: true,
                      } };
                    })()} />
                  </div>

                  {/* <div className={styles.qualificationRow}>
                    <span
                      className={`${styles.qualificationChip} ${
                        styles[getBidderAiStatus(bidder)]
                      }`}
                    >
                      <i className="pi pi-sparkles" aria-hidden="true" />
                      Qualified By AI
                    </span>
                    <span
                      className={`${styles.qualificationChip} ${
                        styles[bidderStatus]
                      }`}
                    >
                      {bidderStatus === "pending" ? "Officer decision pending" : "Qualified By Officer"}
                    </span>
                    <button
                      type="button"
                      className={styles.commentButton}
                      aria-label="View comments"
                      onClick={() => setCommentBidder(bidder)}
                    >
                      <i className="pi pi-comment" aria-hidden="true" />
                    </button>
                  </div> */}

                  <label className={styles.searchBox}>
                    <i className="pi pi-search" aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search Document"
                      value={searchByBidderId[bidderId] ?? ""}
                      onChange={(event) =>
                        handleSearchChange(bidderId, event.target.value)
                      }
                    />
                  </label>

                  <div className={styles.tabs} role="tablist">
                    {bidderTabs.map(({ value, label }) => (
                      <button
                        key={value}
                        className={activeTab === value ? styles.activeTab : ""}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === value}
                        onClick={() => handleTabChange(bidderId, value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeTab === "marks" ? (
                    <CardMarks
                      tenderDocumentId={tenderDocumentId ?? ""}
                      vendorDocumentId={Number(bidder.vendorDocumentId)}
                      clauses={bidder.technical?.criteria ?? []}
                      onOpen={() =>
                        navigate(
                          `/mapping-criteria?${new URLSearchParams({
                            tenderDocumentId: tenderDocumentId ?? "",
                            vendorDocumentId: String(bidder.vendorDocumentId),
                            fileName: bidder.fileName ?? "",
                            tab: "technical",
                          })}`
                        )
                      }
                    />
                  ) : activeTab === "documents" ? (
                    <>
                      {filteredDocuments.length > 0 && (
                        <div className={styles.criteriaHeader}>
                          <span>Document</span>
                          <span>AI</span>
                          <span>Manual</span>
                        </div>
                      )}
                      <ol
                        className={styles.documentList}
                        aria-label="Bidder documents"
                      >
                        {filteredDocuments.length ? (
                          filteredDocuments.map((document, index) => (
                            <li key={`${document.documentName}-${index}`}>
                              <div className={styles.documentRow}>
                                <span>{document.documentName}</span>
                                <StatusIcon
                                  source="AI"
                                  status={getAiStatusKind(document.aiResult)}
                                />
                                <StatusIcon
                                  source="Manual"
                                  status={getStatusKind(document.manuallyPqScrutinyStatus)}
                                />
                              </div>
                            </li>
                          ))
                        ) : (
                          <li className={styles.emptyCriteria}>
                            {searchTerm
                              ? "No matching documents found"
                              : "No documents found"}
                          </li>
                        )}
                      </ol>
                    </>
                  ) : (
                    <>
                      <div className={styles.criteriaHeader}>
                        <span>
                          Criteria Matched{" "}
                          {searchTerm
                            ? `${filteredCriteria.length}/${
                                activeTotal || criteria.length
                              }`
                            : activeTotal || criteria.length}
                        </span>
                        <span>AI</span>
                        <span>Manual</span>
                      </div>

                      <ol className={styles.criteriaList}>
                        {filteredCriteria.length ? (
                          filteredCriteria.map((item, index) => {
                            const aiStatus = getAiStatusKind(item.aiResult);
                            const manualStatus = getStatusKind(item.manuallyPqScrutinyStatus);

                            return (
                              <li key={getCriteriaId(item, index)}>
                                <span className={styles.criteriaTitle}>
                                  {item.clauseNo && <em>{item.clauseNo}</em>}
                                  {item.title || "Criterion"}
                                </span>
                                <StatusIcon source="AI" status={aiStatus} />
                                <StatusIcon source="Manual" status={manualStatus} />
                              </li>
                            );
                          })
                        ) : searchTerm ? (
                          <li className={styles.emptyCriteria}>
                            No matching criteria found
                          </li>
                        ) : (
                          <li className={styles.emptyCriteria}>No criteria found</li>
                        )}
                      </ol>
                    </>
                  )}
                </article>
                      )
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.stateBlock}>
            No bidders have completed criteria review for this tender.
          </div>
        )}
      </div>

      <footer className={styles.bottomNavigation}>
        <button
          className={styles.nextStepButton}
          type="button"
          onClick={() => navigate("/dashboard")}
        >
          <span>Next</span>
          <strong>Exit</strong>
        </button>
        <button
          className={styles.arrowButton}
          type="button"
          aria-label="Exit"
          onClick={() => navigate("/dashboard")}
        >
          <i className="pi pi-arrow-right" aria-hidden="true" />
        </button>
      </footer>

      <Modal
        isOpen={Boolean(commentBidder)}
        title="Bidder Decision Comment"
        onClose={() => setCommentBidder(null)}
        className={styles.commentModal}
        bodyClassName={styles.commentModalBody}
        hideHeader
      >
        {commentBidder && (
          <div className={styles.commentPopup}>
            <header className={styles.commentPopupHeader}>
              <h2>{getBidderDisplayName(commentBidder)}</h2>
              <span>{tenderNumber}</span>
            </header>

            <div className={styles.commentPopupSection}>
              <span>Final Decision</span>
              <strong
                className={
                  getStatusKind(commentBidder.finalQualifyingStatus) === "rejected"
                    ? styles.finalDecisionRejected
                    : styles.finalDecisionApproved
                }
              >
                {getFinalDecisionText(commentBidder.finalQualifyingStatus)}
              </strong>
            </div>

            <div className={styles.commentPopupSection}>
              <span>Officer's Note</span>
              <p>{commentBidder.finalSelectionComment || "No comment found"}</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={showCloseTenderConfirmation}
        title="Close Tender Confirmation"
        onClose={() => setShowCloseTenderConfirmation(false)}
        className={styles.confirmationModal}
        bodyClassName={styles.confirmationModalBody}
      >
        <div className={styles.confirmationContent}>
          <p>Are you sure you want to close this tender?</p>
          <div className={styles.confirmationActions}>
            <AppButton
              type="button"
              label="No"
              className={styles.confirmationNoButton}
              disabled={closeTenderLoading}
              onClick={() => setShowCloseTenderConfirmation(false)}
            />
            <AppButton
              type="button"
              label="Yes"
              className={styles.confirmationYesButton}
              disabled={closeTenderLoading}             
              onClick={handleConfirmCloseTender}
            />
          </div>
        </div>
      </Modal>
    </section>
  );
};

interface StatusIconProps {
  source: "AI" | "Manual";
  status: StatusKind;
}

const StatusIcon = ({ source, status }: StatusIconProps) => {
  const label = `${source}: ${status === "partial" ? "flagged" : status}`;

  return (
    <span
      className={`${styles.statusIcon} ${styles[status]}`}
      role="img"
      aria-label={label}
      title={label}
    >
      {status === "partial" ? (
        <img src={flagIcon} alt="" aria-hidden="true" />
      ) : (
        <i
          className={
            status === "rejected"
              ? "pi pi-times"
              : status === "pending"
                ? "pi pi-clock"
                : "pi pi-check"
          }
          aria-hidden="true"
        />
      )}
    </span>
  );
};

const CompareSheet = () => {
  const [params] = useSearchParams();
  return <CompareSheetContent key={params.get('tenderDocumentId') ?? ''} />;
};

export default CompareSheet;

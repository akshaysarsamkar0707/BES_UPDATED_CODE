
import { useNavigate, useSearchParams } from "react-router-dom";
import { validDocumentId } from "@/features/dashboard/utils/dashboard.utils";
import "@/assets/fonts/primeicons/primeicons.css";

import BidExtractedInformation from "../../components/tender-analysis/bid-extracted-information/BidExtractedInformation";
import TenderTopInfo from "../../components/tender-analysis/tender-top-info/TenderTopInfo";
import { useTokenStore } from '@/store/tokenStore';
import SonnerToastMassage from "../../components/shared/sonner-toast-massage/SonnerToastMassage";
import { showSonnerToastMassage } from "../../components/shared/sonner-toast-massage/toastMassageService";
import { useBidExtractedInfoStore } from "../../services/tender/bidExtractedInfoStore";
import { useTenderInfoStore } from "../../services/tender/tenderInfoStore";
import { useTenderUpdateStore } from "../../services/tender/tenderUpdateStore";
import styles from "./TenderAnalysis.module.scss";

const TenderAnalysis = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accessToken = useTokenStore((state) => state.accessToken);
  const tenderHeader = useTenderInfoStore((state) => state.tenderHeader);
  const bidExtractedInfo = useBidExtractedInfoStore(
    (state) => state.bidExtractedInfo
  );
  const updateExtractedData = useTenderUpdateStore(
    (state) => state.updateExtractedData
  );
  const updateLoading = useTenderUpdateStore((state) => state.loading);
  const updateError = useTenderUpdateStore((state) => state.error);
  const tenderDocumentId =
    searchParams.get("tenderDocumentId") ?? tenderHeader?.tenderDocumentId;
  const extractedDataId =
    validDocumentId(searchParams.get("extractedDataId")) ??
    validDocumentId(searchParams.get("extractedDocumentId")) ??
    (String(tenderHeader?.tenderDocumentId) === String(tenderDocumentId) ? tenderHeader?.extractedDataId : null);
  const canUpdateTender = Boolean(tenderDocumentId && extractedDataId);
  const getBidderMainPath = () => {
    if (!tenderDocumentId) return "/bidder-main";

    return `/bidder-main?tenderDocumentId=${encodeURIComponent(
      String(tenderDocumentId)
    )}`;
  };

  const handleUploadBiddersClick = async () => {
    // Never send an empty body: it would overwrite the stored extraction.
    if (!tenderDocumentId || !extractedDataId || !bidExtractedInfo) return;

    try {
      const response = await updateExtractedData(
        {
          extractedDataId,
          tendorDocumentId: tenderDocumentId,
          extractedFile: bidExtractedInfo,
        },
        accessToken
      );

      showSonnerToastMassage(
        "success",
        response.message ?? "Tender data updated successfully"
      );
      navigate(getBidderMainPath());
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error ? error.message : "Failed to update tender data"
      );
    }
  };

  return (
    <section className={styles.bidReviewScreen} aria-label="Bid review">
      <SonnerToastMassage />
      <div className={styles.reviewContent}>
        <TenderTopInfo />
        <BidExtractedInformation />
      </div>

      <div className={styles.bottomActions} aria-label="Bid review actions">
        <button
          type="button"
          className={styles.previousAction}
          onClick={() => navigate("/tenders")}
        >
          <span>Previous</span>
          <strong>Save &amp; Exit</strong>
        </button>

        <button
          type="button"
          className={styles.nextAction}
          disabled={!canUpdateTender || !bidExtractedInfo || updateLoading}
          aria-busy={updateLoading}
          onClick={handleUploadBiddersClick}
        >
          <span className={styles.nextText}>
            <span>Next</span>
            <strong>
              {updateLoading ? "Saving Tender Analysis..." : "All Good Upload Bidders"}
            </strong>
            {updateError && <em>{updateError}</em>}
          </span>
          <i className="pi pi-arrow-right" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};

export default TenderAnalysis;

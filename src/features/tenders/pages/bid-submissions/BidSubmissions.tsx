import TenderTopInfo from "../../components/tender-analysis/tender-top-info/TenderTopInfo";
import "@/assets/fonts/primeicons/primeicons.css";
import BidderUploadPanel from "../../components/bid-submissions/bidder-upload-panel/BidderUploadPanel";
import BiddersListPanel from "../../components/bid-submissions/bidders-list-panel/BiddersListPanel";
import styles from "./BidSubmissions.module.scss";

const BidSubmissions = () => {
  return (
    <section className={styles.bidderMainScreen} aria-label="Bid submissions">
      <TenderTopInfo />

      <div className={styles.pageHeader}>
        <h1>Bid Submissions</h1>
        <p>
          Upload a bidder's submission package to begin AI-assisted document
          mapping and compliance evaluation.
        </p>
      </div>

      <div className={styles.panelGrid}>
        <BiddersListPanel />
        <BidderUploadPanel />
      </div>
    </section>
  );
};

export default BidSubmissions;

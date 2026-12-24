import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import AppButton from "../../shared/appbutton/AppButton";
import CustomUploadPdfButton from "../../shared/customupload/CustomUploadPdfButton";
import { useTokenStore } from '@/store/tokenStore';
import { useTenderInfoStore } from "../../../services/tender/tenderInfoStore";
import {
  bidderUploadAccept,
  bidderUploadFormatError,
  getBidderUploadFileType,
  useUploadBidderStore,
} from "../../../services/bidders/uploadBidder";
import styles from "./BidderUploadPanel.module.scss";

const formatFileSize = (size: number) => {
  const sizeInMb = size / (1024 * 1024);

  return `${sizeInMb < 0.1 ? "< 0.1" : sizeInMb.toFixed(1)} MB`;
};

const getFileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;

const mergeFiles = (currentFiles: File[], incomingFiles: File[]) => {
  const filesByKey = new Map(
    [...currentFiles, ...incomingFiles].map((file) => [getFileKey(file), file])
  );
  return Array.from(filesByKey.values());
};

const BidderUploadPanel = () => {
  const [searchParams] = useSearchParams();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const accessToken = useTokenStore((state) => state.accessToken);
  const tenderHeader = useTenderInfoStore((state) => state.tenderHeader);
  const uploadBidder = useUploadBidderStore((state) => state.uploadBidder);
  const tenderDocumentId =
    searchParams.get("tenderDocumentId") ?? tenderHeader?.tenderDocumentId;

  const handleFilesSelect = (files: File[]) => {
    if (files.some((file) => !getBidderUploadFileType(file))) {
      setValidationMessage(bidderUploadFormatError);
      return;
    }

    setValidationMessage(null);

    setSelectedFiles((currentFiles) => mergeFiles(currentFiles, files));
  };

  const removeFile = (indexToRemove: number) => {
    setSelectedFiles((currentFiles) =>
      currentFiles.filter((_, index) => index !== indexToRemove)
    );
    setValidationMessage(null);
  };

  const handleAnalyzeBidder = async () => {
    if (selectedFiles.length === 0) {
      setValidationMessage("Please select at least one file before analysis.");
      return;
    }

    if (!tenderDocumentId) {
      setValidationMessage("Tender details are unavailable. Please try again.");
      return;
    }

    setValidationMessage(null);

    const filesToAnalyze = [...selectedFiles];
    setSelectedFiles([]);

    try {
      await uploadBidder(
        filesToAnalyze,
        tenderDocumentId,
        accessToken,
        String(tenderHeader?.bidNumber ?? "NA")
      );
    } catch (error) {
      const { failedFiles } = error as { failedFiles?: File[] };

      setSelectedFiles((currentFiles) =>
        mergeFiles(currentFiles, failedFiles ?? filesToAnalyze)
      );
      setValidationMessage(
        error instanceof Error ? error.message : "Failed to upload bidder"
      );
    }
  };

  return (
    <aside className={styles.uploadPanel} aria-labelledby="add-bidder-title">
      <div className={styles.header}>
        <h2 id="add-bidder-title">Add Bid Submission</h2>
        <p>Upload a complete submission package for one or more bids.</p>
      </div>

      <div className={styles.uploadGroup}>
        <span className={styles.fieldLabel}>Upload File</span>

        <div className={styles.dropzone}>
          <i className="pi pi-cloud-upload" aria-hidden="true" />
          <strong>Drop file or browse</strong>
          <span>PDF or ZIP files</span>
          <CustomUploadPdfButton
            label="Browse Files"
            accept={bidderUploadAccept}
            multiple
            onFilesSelect={handleFilesSelect}
            className={styles.browseButton}
          />
        </div>
      </div>

      {selectedFiles.length > 0 && (
        <div className={styles.uploads}>
          <span className={styles.fieldLabel}>Uploads</span>

          {selectedFiles.map((file, index) => (
            <div
              className={styles.uploadItem}
              key={getFileKey(file)}
            >
              <span className={styles.fileIcon} aria-hidden="true">
                <i className="pi pi-file" />
              </span>
              <span className={styles.fileText}>
                <strong>{file.name}</strong>
                <span>{getBidderUploadFileType(file)} - {formatFileSize(file.size)}</span>
              </span>
              <button
                className={styles.removeFileButton}
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => removeFile(index)}
              >
                <i className="pi pi-times" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {validationMessage && (
        <p className={styles.validationMessage} role="alert">
          {validationMessage}
        </p>
      )}

      <AppButton
        type="button"
        className={styles.analyzeButton}
        onClick={handleAnalyzeBidder}
        label={
          <span className={styles.analyzeContent}>
            <i className="pi pi-sparkles" aria-hidden="true" />
            <span>Analyze Bid with AI</span>
          </span>
        }
      />
    </aside>
  );
};

export default BidderUploadPanel;

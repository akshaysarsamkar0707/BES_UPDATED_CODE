import { Stepper } from "../stepper/Stepper";
import styles from "./BidUpload.module.scss";
import aiStar from "@/assets/images/svg/ai-star.svg";
import { HELP, STEPS } from "./utils/BidUpload.utils";
import { FileUpload } from "../file-upload/FileUpload";
import { Upload, FileText, X } from "@/constants/Icons";
import type { BidUploadProps } from "@/types/BidUpload.type";

export function BidUpload({activeStep = 0,completed,isAnalyzing,selectedFiles = [],uploadError,onFilesSelect,onRemoveFile,onPreview,onStartAnalysis,}: BidUploadProps) {
  return (
    <section className={styles["bid-upload"]} aria-label="New evaluation upload">
      <div className={styles["bid-upload__main-panel"]}>
        <h2 className={styles["bid-upload__module-title"]}>New Evaluation</h2>

        <Stepper
          steps={STEPS}
          activeStep={activeStep}
          completed={completed}
          className={styles["bid-upload__upload-stepper"]}
        />

        <div className={styles["bid-upload__upload-card"]}>
          <div className={styles["bid-upload__upload-header"]}>
            <h3>Upload Tender File</h3>
            <p> Please upload one PDF, several PDFs, or one ZIP of PDFs, and make sure each file is under 25 MB.</p>
          </div>
          <div className={styles["bid-upload__dropzone"]}>
            <Upload size={26} color="#078f81" />
            <strong>Drop files or browse</strong>
            <span>Format: PDF or ZIP Max file size: 25 MB</span>
            <FileUpload
              label="Browse Files"
              accept="application/pdf,.zip"
              multiple
              maxFileSize={25 * 1024 * 1024}
              disabled={isAnalyzing}
              onFilesSelect={onFilesSelect}
              className={styles["bid-upload__browse-button"]}
            />
          </div>
          {selectedFiles.length > 0 && (
            <ul  className={styles["bid-upload__selected-files"]}  aria-label="Selected tender files">
              {selectedFiles.map((file, index) => (
                <li  className={styles["bid-upload__selected-file"]}  key={`${file.name}-${file.size}-${file.lastModified}`}>
                  <FileText size={12} />
                  <span className={styles["bid-upload__selected-file-name"]}>{file.name}  </span>
                  <span className={styles["bid-upload__selected-file-meta"]}> {/\.zip$/i.test(file.name) ? "ZIP" : "PDF"} -{" "} {(file.size / 1048576).toFixed(1)} MB</span>
                  <button
                    className={styles["bid-upload__remove-file-button"]}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => onRemoveFile?.(index)}
                    aria-label={`Remove ${file.name}`}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className={styles["bid-upload__actions"]}>
            <button
              type="button"
              className={styles["bid-upload__preview-button"]}
              onClick={onPreview}
            >
              Preview
            </button>
            <button
              type="button"
              className={styles["bid-upload__analysis-button"]}
              disabled={isAnalyzing}
              onClick={onStartAnalysis}
            >
              <span className={styles["bid-upload__analysis-content"]}>
                <img
                  src={aiStar}
                  alt=""
                  className={styles["bid-upload__analysis-icon"]}
                />
                <span>{isAnalyzing ? "Analyzing..." : "Start Analysis"}</span>
              </span>
            </button>
          </div>
          {uploadError && (
            <p className={styles["bid-upload__upload-error"]} role="alert">
              {uploadError}
            </p>
          )}
        </div>
      </div>
      <aside
        className={styles["bid-upload__help-panel"]}
        aria-labelledby="bid-upload-help-title"
      >
        <h3 id="bid-upload-help-title">How it works</h3>
        <div className={styles["bid-upload__help-list"]}>
          {HELP.map((item) => (
            <div className={styles["bid-upload__help-item"]} key={item.title}>
              <span
                className={`${styles["bid-upload__help-icon"]} ${styles[`bid-upload__${item.tone}`]}`}
              >
                <item.icon size={12} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </section>
  );
}

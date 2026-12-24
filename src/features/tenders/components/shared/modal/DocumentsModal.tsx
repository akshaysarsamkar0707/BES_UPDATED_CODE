import styles from "./documentsModal.module.scss";

interface DocumentLink {
  url: string;
  name: string;
}

interface DocumentsModalProps {
  documents: DocumentLink[];
}

const DocumentsModal = ({ documents }: DocumentsModalProps) => {
  const handleDownload = (url: string, name: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.download = name || "document";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={styles.documentsList}>
      {documents && documents.length > 0 ? (
        documents.map((doc, index) => (
          <div key={index} className={styles.documentItem}>
            <div className={styles.documentIcon}>
              <i className="pi pi-file-pdf" aria-hidden="true" />
            </div>
            <div className={styles.documentContent}>
              <p className={styles.documentName}>{doc.name}</p>
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.documentLink}
                title={doc.url}
              >
                View Document
              </a>
            </div>
            <button
              type="button"
              className={styles.downloadButton}
              onClick={() => handleDownload(doc.url, doc.name)}
              aria-label={`Download ${doc.name}`}
              title="Download"
            >
              <i className="pi pi-download" aria-hidden="true" />
            </button>
          </div>
        ))
      ) : (
        <p className={styles.emptyMessage}>No documents available</p>
      )}
    </div>
  );
};

export default DocumentsModal;

import type { ModalProps } from "@/features/tenders/types/ReferenceModal.type";
import { useEffect } from "react";
import styles from "./modal.module.scss";

const Modal = ({
  isOpen,
  title,
  onClose,
  children,
  className = "",
  bodyClassName = "",
  hideHeader = false,
}: ModalProps) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay} onClick={onClose} role="presentation">
      <div
        className={`${styles.modalContent} ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {!hideHeader && (
          <div className={styles.modalHeader}>
            <h2>{title}</h2>
            <button
              className={styles.closeButton}
              onClick={onClose}
              type="button"
              aria-label="Close modal"
            >
              <i className="pi pi-times" aria-hidden="true" />
            </button>
          </div>
        )}
        <div className={`${styles.modalBody} ${bodyClassName}`}>{children}</div>
      </div>
    </div>
  );
};

export default Modal;

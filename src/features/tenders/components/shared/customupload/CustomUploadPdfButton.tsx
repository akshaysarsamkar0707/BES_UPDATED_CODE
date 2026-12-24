import type { CustomUploadPdfButtonProps } from "@/features/tenders/types/CustomUploadPdfButton.type";
import type { ChangeEvent } from 'react';
import styles from './CustomUploadPdfButton.module.scss';

export default function CustomUploadPdfButton({ onFileSelect, onFilesSelect, disabled, label = 'Upload PDF', className = '', multiple, accept = 'application/pdf', maxFileSize }: CustomUploadPdfButtonProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []).filter((file) => maxFileSize === undefined || file.size <= maxFileSize);
    if (files[0]) onFileSelect?.(files[0]);
    if (files.length) onFilesSelect?.(files);
    event.currentTarget.value = '';
  }
  return <label className={`${styles.uploadButton} ${className}`}><span className="p-button">{label}</span><input className={styles.uploadInput} type="file" accept={accept} multiple={multiple} disabled={disabled} onChange={handleChange}/></label>;
}


export interface CustomUploadPdfButtonProps {
  onFileSelect?: (file: File) => void;
  onFilesSelect?: (files: File[]) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
  multiple?: boolean;
  accept?: string;
  maxFileSize?: number;
}


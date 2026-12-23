export type ToastType = 'success' | 'error' | 'warning' | 'info';
export interface ToastItem { id: string; type: ToastType; message: string; duration: number }

import type { ToastItem, ToastType } from './toast.types';
export interface ToastState { items: ToastItem[]; add: (message: string, type?: ToastType, duration?: number) => void; remove: (id: string) => void }

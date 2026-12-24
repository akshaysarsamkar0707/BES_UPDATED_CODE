import { useToastStore } from '@/store/toastStore';
export function showSonnerToastMassage(type: 'success' | 'error' | 'info' | 'warning', message: string) {
  useToastStore.getState().add(message, type === 'warning' ? 'info' : type);
}

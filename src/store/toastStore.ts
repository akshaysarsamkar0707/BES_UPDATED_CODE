import { create } from "zustand";
import type { ToastState } from "@/types/toast-store.type";
let nextId = 0;
export const useToastStore = create<ToastState>((set) => ({
  items: [],
  add: (message, type = "info", duration = 5000) => set((state) => ({items: [ ...state.items, { id: String(++nextId), message, type, duration }, ],})),
  remove: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

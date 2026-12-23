import type { TokenState } from "@/features/auth/types/token-store.type";
import { create } from "zustand";

function read(key: string): string | null {
  try {
    const value = sessionStorage.getItem(key);
    return value && value !== "null" && value !== "undefined" ? value : null;
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    /* In-memory sessions still work when storage is unavailable. */
  }
}
export const useTokenStore = create<TokenState>((set) => ({
  accessToken: read("accessToken"),
  refreshToken: read("refreshToken"),
  setTokens: (accessToken, refreshToken) => {
    write("accessToken", accessToken);
    write("refreshToken", refreshToken);
    set({ accessToken, refreshToken });
  },
  clearTokens: () => {
    write("accessToken", null);
    write("refreshToken", null);
    set({ accessToken: null, refreshToken: null });
  },
}));

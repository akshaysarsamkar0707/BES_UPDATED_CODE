import { authService } from '@/features/auth/services/auth.service';
import type { LoginRequest } from '@/features/auth/types/auth.types';
import { useAuthStore } from '@/store/authStore';
import { useTokenStore } from '@/store/tokenStore';

export function useAuth() {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  async function login(input: LoginRequest) {
    const result = await authService.login(input);
    useTokenStore.getState().setTokens(result.token, result.refreshToken ?? null);
    try {
      const userInfo = await authService.userInfo();
      useAuthStore.getState().setUser(userInfo);
    } catch (error) {
      useTokenStore.getState().clearTokens();
      throw error;
    }
  }
  function logout() {
    useTokenStore.getState().clearTokens();
    useAuthStore.getState().clear();
  }
  return { user, status, login, logout };
}

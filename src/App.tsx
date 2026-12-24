import './App.scss';
import { Suspense, useEffect } from 'react';
import { CommonLoader } from '@/components/common/loader/CommonLoader';
import { useActiveRequests } from '@/store/requestCounter';
import { BrowserRouter } from 'react-router-dom';
import { Toast } from '@/components/common/toast/Toast';
import { authService } from '@/features/auth/services/auth.service';
import { AppRoutes } from '@/routes/app-routes/AppRoutes';
import { setUnauthorizedHandler } from '@/services/api/http.service';
import { useAuthStore } from '@/store/authStore';
import { useTokenStore } from '@/store/tokenStore';
import { useToastStore } from '@/store/toastStore';
import { scheduleRequest } from '@/utils/scheduleRequest';

export default function App() {
  const activeRequests = useActiveRequests();
  const globalLoader = activeRequests > 0 ? <CommonLoader size="fullscreen" /> : null;
  const routeLoader = <CommonLoader size="section" />;
  useEffect(() => {
    const controller = new AbortController();
    setUnauthorizedHandler(() => {
      if (useAuthStore.getState().status === 'authenticated') {
        useAuthStore.getState().clear();
        useToastStore.getState().add('Your session has expired. Please sign in again.', 'warning');
      }
    });
    const tokens = useTokenStore.getState();
    async function initialize() {
      try {
        if (!tokens.accessToken && tokens.refreshToken) {
          const response = await authService.refresh(tokens.refreshToken, { signal: controller.signal, skipGlobalLoader: true });
          const data = response.data ?? response.DATA ?? response;
          const token = data.accessToken ?? data.token;
          if (controller.signal.aborted) return;
          if (!token) throw new Error('Access token not received from server.');
          if (useTokenStore.getState().refreshToken !== tokens.refreshToken) return;
          useTokenStore.getState().setTokens(token, data.refreshToken ?? tokens.refreshToken);
        }
        if (!useTokenStore.getState().accessToken) { useAuthStore.getState().clear(); return; }
        const user = await authService.userInfo(controller.signal, { skipGlobalLoader: true });
        if (!controller.signal.aborted) useAuthStore.getState().setUser(user);
      } catch {
        if (controller.signal.aborted) return;
        useTokenStore.getState().clearTokens();
        useAuthStore.getState().clear();
        useToastStore.getState().add('Unable to restore your session. Please sign in again.', 'warning');
      }
    }
    scheduleRequest(controller.signal, () => { void initialize(); });
    return () => controller.abort();
  }, []);
  return <BrowserRouter><Suspense fallback={routeLoader}><AppRoutes/></Suspense>{globalLoader}<Toast/></BrowserRouter>;
}

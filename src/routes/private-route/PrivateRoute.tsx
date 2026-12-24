import "./PrivateRoute.module.scss";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { CommonLoader } from "@/components/common/loader/CommonLoader";
import { useAuthStore } from "@/store/authStore";
import { useTokenStore } from "@/store/tokenStore";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton/DashboardSkeleton";
export function PrivateRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") {
    const { accessToken, refreshToken } = useTokenStore.getState();
    if ((location.pathname === "/dashboard" || location.pathname === "/") && (accessToken || refreshToken)) {
      return <DashboardSkeleton />;
    }
    return accessToken || refreshToken ? <CommonLoader message="Checking your session..." /> : null;
  }
  return status === "authenticated" ? ( <Outlet />) : (
    <Navigate to={"/login"} replace state={{ from: location.pathname + location.search + location.hash }}/>
  );
}

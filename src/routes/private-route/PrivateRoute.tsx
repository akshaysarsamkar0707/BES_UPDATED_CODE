import "./PrivateRoute.module.scss";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { CommonLoader } from "@/components/common/loader/CommonLoader";
import { useAuthStore } from "@/store/authStore";
export function PrivateRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") return <CommonLoader message="Checking your session..." />;
  return status === "authenticated" ? ( <Outlet />) : (
    <Navigate to={"/login"} replace state={{ from: location.pathname + location.search + location.hash }}/>
  );
}

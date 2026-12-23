import type { RoleRouteProps } from "@/types/RoleRoute.type";
import "./RoleRoute.module.scss";
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
export function RoleRoute({ roles }: RoleRouteProps) {
  const user = useAuthStore((s) => s.user);
  return user && user.roles?.some((role) => roles.includes(role.roleName)) ? (
    <Outlet />
  ) : (
    <Navigate to={"/unauthorized"} replace />
  );
}

import "./PublicRoute.module.scss";
import { Navigate, Outlet } from 'react-router-dom';
import { CommonLoader } from '@/components/common/loader/CommonLoader';
import { useAuthStore } from '@/store/authStore';
export function PublicRoute() { const status = useAuthStore((s) => s.status); if (status === 'loading') return <CommonLoader message="Checking your session..."/>; return status === 'authenticated' ? <Navigate to="/dashboard" replace/> : <Outlet/>; }

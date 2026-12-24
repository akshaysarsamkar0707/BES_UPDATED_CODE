import { lazy } from 'react';
import { Layout } from '@/layouts/Layout';
import styles from './AppRoutes.module.scss';
import { RoleRoute } from '../role-route/RoleRoute';
import { PublicRoute } from '../public-route/PublicRoute';
import { PrivateRoute } from '../private-route/PrivateRoute';
import type { RouteMessageProps } from '@/types/AppRoutes.type';
import { COMPARISON_ROUTES } from '@/features/tenders/components/comparison-sheet/comparison-sheet.routes';
import { SCORECARD_ROUTE } from '@/features/tenders/components/scorecard/scorecard.utils';
import { Link, Navigate, Route, Routes } from 'react-router-dom';



import { Dashboard } from '@/features/dashboard/pages/dashboard/Dashboard';
const TenderList = lazy(() => import('@/features/tenders/pages/tender-list/TenderList').then((module) => ({ default: module.TenderList })));
const TenderAnalysis = lazy(() => import('@/features/tenders/pages/tender-analysis/TenderAnalysis'));
const BidSubmissions = lazy(() => import('@/features/tenders/pages/bid-submissions/BidSubmissions'));
const AiInAction = lazy(() => import('@/features/tenders/pages/ai-in-action/AiInAction'));
const BidderDocumentScrutiny = lazy(() => import('@/features/tenders/pages/pq-scrutiny/BidderDocumentScrutiny'));
const CriteriaMapping = lazy(() => import('@/features/tenders/pages/mapping-criteria/CriteriaMapping'));
const CompareSheet = lazy(() => import('@/features/tenders/pages/comparison-sheet/CompareSheet'));
const Scorecard = lazy(() => import('@/features/tenders/pages/scorecard/Scorecard'));
const Login = lazy(() => import('@/features/auth/pages/login/Login').then((module) => ({ default: module.Login })));
const Register = lazy(() => import('@/features/auth/pages/register/Register').then((module) => ({ default: module.Register })));
const ForgotPassword = lazy(() => import('@/features/auth/pages/forgot-password/ForgotPassword').then((module) => ({ default: module.ForgotPassword })));

function Message({ title, description }: RouteMessageProps) {
  return <section className={styles["app-routes"]}><h1>{title}</h1><p>{description}</p><Link to="/dashboard">Go to overview</Link></section>;
}

export function AppRoutes() {
  return <Routes>
    <Route element={<PublicRoute/>}>
      <Route path="/login" element={<Login/>}/>
      <Route path="/register" element={<Register/>}/>
      <Route path="/forgot-password" element={<ForgotPassword/>}/>
      <Route path="/reset-password" element={<Navigate to="/forgot-password" replace/>}/>
    </Route>
    <Route element={<Layout/>}>
      <Route element={<PrivateRoute/>}>
        <Route index element={<Navigate to="/dashboard" replace/>}/>
        <Route path="/dashboard" element={<Dashboard/>}/><Route path="/tenders" element={<TenderList/>}/>
        <Route path="/bid-review" element={<TenderAnalysis/>}/>
        <Route path="/bidder-main" element={<BidSubmissions/>}/>
        <Route path="/ai-in-action" element={<AiInAction/>}/>
        <Route path="/bidder-document-scrutiny" element={<BidderDocumentScrutiny/>}/>
        <Route path="/mapping-criteria" element={<CriteriaMapping/>}/>
        {COMPARISON_ROUTES.map((path) => <Route key={path} path={path} element={<CompareSheet/>}/>)}
        <Route path={SCORECARD_ROUTE} element={<Scorecard/>}/>
        <Route element={<RoleRoute roles={['admin']}/>}><Route path="/admin" element={<Message title="Administration" description="This page is available to administrators."/>}/></Route>
      </Route>
      <Route path="/unauthorized" element={<Message title="Access unavailable" description="Your account does not have permission to view this page."/>}/>
      <Route path="*" element={<Message title="Page not found" description="The page you are looking for does not exist."/>}/>
    </Route>
  </Routes>;
}

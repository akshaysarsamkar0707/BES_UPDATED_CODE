import { lazy } from 'react';
import { Layout } from '@/layouts/Layout';
import styles from './AppRoutes.module.scss';
import { RoleRoute } from '../role-route/RoleRoute';
import { PublicRoute } from '../public-route/PublicRoute';
import { PrivateRoute } from '../private-route/PrivateRoute';
import type { RouteMessageProps } from '@/types/AppRoutes.type';
import { Link, Navigate, Route, Routes } from 'react-router-dom';



const Home = lazy(() => import('@/features/home/pages/Home').then((module) => ({ default: module.Home })));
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
        <Route path="/dashboard" element={<Home/>}/>
        <Route element={<RoleRoute roles={['admin']}/>}><Route path="/admin" element={<Message title="Administration" description="This page is available to administrators."/>}/></Route>
      </Route>
      <Route path="/unauthorized" element={<Message title="Access unavailable" description="Your account does not have permission to view this page."/>}/>
      <Route path="*" element={<Message title="Page not found" description="The page you are looking for does not exist."/>}/>
    </Route>
  </Routes>;
}

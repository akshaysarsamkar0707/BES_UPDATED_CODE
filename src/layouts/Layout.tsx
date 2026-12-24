import { Outlet, useLocation } from 'react-router-dom';
import { DashboardHeader } from '@/components/dashboard-header/DashboardHeader';
import { Sidebar } from '@/components/sidebar/Sidebar';
import styles from './Layout.module.scss';
export function Layout() {
  const { pathname } = useLocation();
  const layoutClass = pathname === '/scorecard' ? `${styles["layout"]} ${styles["layout__scorecard-layout"]}` : styles["layout"];
  return <div className={layoutClass}><a href="#main-content" className={styles["layout__skip"]}>Skip to content</a><Sidebar/><div className={styles["layout__content"]}><DashboardHeader/><main id="main-content" className={styles["layout__content-body"]}><Outlet/></main></div></div>;
}

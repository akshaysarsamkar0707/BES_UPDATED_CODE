import { Outlet } from 'react-router-dom';
import { Navbar } from '@/components/navbar/Navbar';
import { Footer } from '@/components/footer/Footer';
import styles from './Layout.module.scss';
export function Layout() { return <div className={styles["layout"]}><a href="#main-content" className={styles["layout__skip"]}>Skip to content</a><Navbar/><main id="main-content" className={styles["layout__main"]}><Outlet/></main><Footer/></div>; }

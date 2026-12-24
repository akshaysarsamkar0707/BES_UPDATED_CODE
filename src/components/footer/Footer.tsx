import { APP_NAME } from "@/config/environment";
import styles from "./Footer.module.scss";
export function Footer() {
  return (
    <footer className={styles["footer"]}>
      <span> ? {new Date().getFullYear()} {APP_NAME}</span>
      <span>Built for the work ahead.</span>
    </footer>
  );
}

import styles from "./AuthLayout.module.scss";
import logo from "@/assets/images/svg/hnt-logo.svg";
import PanelBackdrop from "../panel-backdrop/PanelBackdrop";
import EvaluationScene from "../evaluation-scene/EvaluationScene";
import type { AuthLayoutProps } from "../../types/AuthLayout.type";

export function AuthLayout({ title, description, wide, children,}: AuthLayoutProps) {
  return (
    <main className={`${styles["auth-layout"]} ${wide ? styles["auth-layout--wide"] : ""}`}>
      <section  className={styles["auth-layout__visual"]}  aria-label="About the bid evaluation system">
        <PanelBackdrop />
        <div className={styles["auth-layout__visual-content"]}>
          <h2>Every clause, traced to the page that proves it.</h2>
          <p> Reads the tender, maps each bidder's documents to its criteria, and leaves the decision with your evaluation committee.</p>
          <EvaluationScene />
        </div>
      </section>
      <section className={styles["auth-layout__panel"]}>
        <div className={styles["auth-layout__content"]}>
          <img className={styles["auth-layout__logo"]} src={logo} alt="Hare and Turtle AI Solutions"/>
          <h1>Bid Evaluation System</h1>
          <header className={styles["auth-layout__heading"]}><h2>{title}</h2>{description && <p>{description}</p>}</header>
          {children}
        </div>
        <footer className={styles["auth-layout__footer"]}> &copy; {new Date().getFullYear()} Hare &amp; Turtle AI Solutions. All rights reserved.</footer>
      </section>
    </main>
  );
}

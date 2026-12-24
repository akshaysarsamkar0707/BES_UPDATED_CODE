import { useAuth } from "@/hooks/useAuth";
import styles from "./Navbar.module.scss";
import { APP_NAME } from "@/config/environment";
import { useToastStore } from "@/store/toastStore";
import { Button } from "@/components/common/button/Button";
import { LayoutDashboard, LogOut } from "@/constants/Icons";
import { Link, NavLink, useNavigate } from "react-router-dom";

export function Navbar() {
  const { user, logout } = useAuth();
  const add = useToastStore((s) => s.add);
  const navigate = useNavigate();
  function signOut() {
    logout();
    add("You have signed out.", "success");
    navigate("/login", { replace: true });
  }
  return (
    <header className={styles["navbar"]}>
      <div className={styles["navbar__inner"]}>
        <Link className={styles["navbar__brand"]} to="/dashboard">
          <span className={styles["navbar__mark"]}> <LayoutDashboard size={19} /> </span>
          <span> {APP_NAME} <small>WORKSPACE</small> </span>
        </Link>
        {user && (
          <nav aria-label="Main navigation" className={styles["navbar__nav"]}>
            <NavLink  to="/dashboard"  end  className={({ isActive }) => isActive ? styles["navbar--active"] : ""}> Overview </NavLink>
          </nav>
        )}
        <div className={styles["navbar__actions"]}>
          {user && (
            <>
              <span className={styles["navbar__user"]}>
                <strong>{user.personName}</strong>
                <small>{user.roles?.[0]?.roleName || "User"}</small>
              </span>
              <Button variant="ghost" onClick={signOut} aria-label="Sign out">
                <LogOut size={18} />
                <span className={styles["navbar__signout"]}>Sign out</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

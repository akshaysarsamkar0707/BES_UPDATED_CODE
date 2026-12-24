import { useAuth } from "@/hooks/useAuth";
import styles from "./Sidebar.module.scss";
import { useToastStore } from "@/store/toastStore";
import logo from "@/assets/images/svg/hnt-logo.svg";
import { useEffect, useRef, useState } from "react";
import homeIcon from "@/assets/images/svg/home-gray.svg";
import { LogOut, PanelLeftClose } from "@/constants/Icons";
import tenderIcon from "@/assets/images/svg/bids-gray.svg";
import usersIcon from "@/assets/images/svg/users-gray.svg";
import { useLocation, useNavigate } from "react-router-dom";
import logoGreen from "@/assets/images/png/hnt-logo-green.png";
import homeActiveIcon from "@/assets/images/svg/home-white.svg";
import tenderActiveIcon from "@/assets/images/svg/bids-white.svg";

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const profileRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(true);
  const addToast = useToastStore((state) => state.add);
  const homeActive = location.pathname === "/dashboard";
  const [profileOpen, setProfileOpen] = useState(false);
  const initials = (user?.personName || "User").split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();const tendersActive = !homeActive;

  useEffect(() => {
    if (!profileOpen) return;

    function pointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !profileRef.current?.contains(event.target)
      )
        setProfileOpen(false);
    }

    function key(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }

    document.addEventListener("pointerdown", pointer);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", pointer); document.removeEventListener("keydown", key);};
  }, [profileOpen]);

  function signOut() {
    logout();
    setProfileOpen(false);
    addToast("Logout successful", "success");
    navigate("/login", { replace: true });
  }

  return (
    <aside className={`${styles["sidebar"]} ${collapsed ? styles["sidebar--collapsed"] : ""} ${profileOpen ? styles["sidebar--profile-open"] : ""}`}>
      <div className={styles["sidebar__sidebar-header"]}>
        {collapsed ? (
          <button type="button" className={`${styles["sidebar__logo-button"]} ${styles["sidebar__e-resize"]}`} aria-label="Expand sidebar" aria-expanded={false} onClick={() => setCollapsed(false)}>
            <img className={styles["sidebar__logo-button-icon"]} src={logoGreen} alt="Expand sidebar"/>
          </button>
        ) : (
          <>
            <img  className={styles["sidebar__brand-logo"]}  src={logo}  alt="HNT"/>
            <button
              type="button"
              className={`${styles["sidebar__collapse-button"]} ${styles["sidebar__w-resize"]}`}
              aria-label="Collapse sidebar"
              aria-expanded
              onClick={() => setCollapsed(true)}
            >
              <PanelLeftClose size={12} />
            </button>
          </>
        )}
      </div>
      <nav className={styles["sidebar__navigation"]} aria-label="Main navigation">
        <button
          type="button"
          className={`${styles["sidebar__menu-item"]} ${homeActive ? styles["sidebar--active"] : ""}`}
          title="Home"
          aria-pressed={homeActive}
          onClick={() => navigate("/dashboard")}
        >
          <img className={styles["sidebar__menu-icon"]} src={homeActive ? homeActiveIcon : homeIcon} alt="Home"/>
          <span>Home</span>
        </button>
        <div className={styles["sidebar__section"]}>
          <span className={styles["sidebar__section-title"]}>Manage</span>
          <div className={styles["sidebar__menu-list"]}>
            <button  type="button"  className={`${styles["sidebar__menu-item"]} ${tendersActive ? styles["sidebar--active"] : ""}`}  title="Tenders"  aria-pressed={tendersActive}  onClick={() => navigate("/tenders")}>
              <img  className={styles["sidebar__menu-icon"]}  src={tendersActive ? tenderActiveIcon : tenderIcon}  alt="Tenders"/>
              <span>Tenders</span>
            </button>
            <button type="button" className={styles["sidebar__menu-item"]} title="Users">
              <img  className={styles["sidebar__menu-icon"]}  src={usersIcon}  alt="Users"/>
              <span>Users</span>
            </button>
          </div>
        </div>
      </nav>
      <div className={styles["sidebar__sidebar-bottom"]} ref={profileRef}>
        {profileOpen && (
          <div className={styles["sidebar__profile-panel"]}>
            <div className={styles["sidebar__profile-panel-header"]}>
              <span className={styles["sidebar__profile-panel-avatar"]}> {initials}</span>
              <div className={styles["sidebar__profile-panel-info"]}>
                  <span className={styles["sidebar__profile-panel-name"]}>  {user?.personName} </span>
                <span className={styles["sidebar__profile-panel-email"]}> {user?.email}</span>
                <span className={styles["sidebar__profile-panel-role"]}> {user?.roles?.[0]?.roleName}</span>
              </div>
            </div>
            <div className={styles["sidebar__profile-divider"]} />
            <button  type="button"  className={styles["sidebar__profile-menu-item"]}>
              Profile
            </button>
            <div className={styles["sidebar__profile-divider"]} />
            <button
              type="button"
              className={styles["sidebar__profile-menu-item"]}
            >
              Help
            </button>
            <button
              type="button"
              className={`${styles["sidebar__profile-menu-item"]} ${styles["sidebar__logout-button"]}`}
              onClick={signOut}
            >
              <LogOut size={12} /> Logout
            </button>
          </div>
        )}
        <button
          type="button"
          className={styles["sidebar__user-profile"]}
          aria-label="Open profile menu"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen(!profileOpen)}
        >
          <span className={styles["sidebar__avatar"]}>
            <span className={styles["sidebar__avatar-initial"]}>
              {initials}
            </span>
          </span>
          <span className={styles["sidebar__user-info"]}>
            <span className={styles["sidebar__user-name"]}>
              {user?.personName}
            </span>
            <span className={styles["sidebar__user-role"]}>
              {user?.roles?.[0]?.roleName}
            </span>
          </span>
        </button>
      </div>
    </aside>
  );
}

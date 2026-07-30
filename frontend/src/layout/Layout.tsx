import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { notificationsApi } from "../api/notifications";
import "./Layout.css";

export function Layout() {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnread(0);
      return;
    }
    let cancelled = false;
    notificationsApi
      .list()
      .then((items) => !cancelled && setUnread(items.filter((n) => !n.isRead).length))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, location.pathname]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="app-header">
        <div className="container app-header-inner">
          <Link to="/" className="brand">
            ImpactPath <span>Africa</span>
          </Link>
          <button
            type="button"
            className={`nav-toggle${menuOpen ? " open" : ""}`}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
          </button>
          <nav aria-label="Primary" className={menuOpen ? "open" : ""}>
            {isAuthenticated ? (
              <>
                {user?.role === "STUDENT" && (
                  <>
                    <Link to="/matches">Matches</Link>
                    <Link to="/applications">Applications</Link>
                    <Link to="/profile">Profile</Link>
                  </>
                )}
                {user?.role === "EMPLOYER" && (
                  <>
                    <Link to="/employer">Dashboard</Link>
                    <Link to="/employer/post">Post</Link>
                  </>
                )}
                {user?.role === "ADMIN" && <Link to="/admin">Admin</Link>}
                <Link to="/notifications">
                  Notifications
                  {unread > 0 && <span className="nav-badge">{unread}</span>}
                </Link>
                <button type="button" className="btn btn-secondary" onClick={logout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Log in</Link>
                <Link to="/register" className="btn btn-primary">
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="app-main container">
        <Outlet />
      </main>
      <footer className="app-footer">
        <div className="container">
          <p>&copy; {new Date().getFullYear()} ImpactPath Africa &mdash; African Leadership University</p>
        </div>
      </footer>
    </div>
  );
}

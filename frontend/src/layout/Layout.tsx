import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./Layout.css";

export function Layout() {
  const { isAuthenticated, user, logout } = useAuth();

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
          <nav aria-label="Primary">
            {isAuthenticated ? (
              <>
                {user?.role === "STUDENT" && <Link to="/profile">My profile</Link>}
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

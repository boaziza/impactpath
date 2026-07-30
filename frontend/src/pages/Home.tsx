import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export function Home() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", textAlign: "center" }}>
      <h1 style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>ImpactPath Africa</h1>
      <p style={{ color: "var(--color-text-muted)", marginBottom: "2rem" }}>
        Career and internship matching for ALU students, scored on mission alignment &mdash; not
        just keywords.
      </p>
      {!isAuthenticated && (
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
          <Link to="/register" className="btn btn-primary">
            Get started
          </Link>
          <Link to="/login" className="btn btn-secondary">
            Log in
          </Link>
        </div>
      )}
      {isAuthenticated && user?.role === "STUDENT" && (
        <Link to="/profile" className="btn btn-primary">
          Go to my profile
        </Link>
      )}
    </div>
  );
}

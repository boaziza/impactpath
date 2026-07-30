import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import type { ApiError } from "../api/types";

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      const from = (location.state as { from?: string } | null)?.from;
      const home =
        user.role === "EMPLOYER" ? "/employer" : user.role === "ADMIN" ? "/admin" : "/matches";
      navigate(from ?? home);
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message ?? "Could not log in. Check your credentials and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h1>Log in</h1>
      <p className="form-subtitle">Welcome back to ImpactPath Africa.</p>
      {formError && <div className="form-error-banner">{formError}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="form-links">
        <Link to="/password/forgot">Forgot password?</Link>
        <Link to="/register">Create an account</Link>
      </p>
    </div>
  );
}

import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "../api/auth";
import type { ApiError } from "../api/types";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email);
      setResetUrl(res.resetUrl ?? null);
      setSubmitted(true);
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="form-page">
        <h1>Check your email</h1>
        <div className="form-success-banner">
          If an account exists for {email}, we've sent a password reset link. It's valid for 1 hour.
        </div>
        {resetUrl && (
          <p className="field-hint">
            No email server is configured for this prototype, so use this reset link directly:{" "}
            <Link to={resetUrl.replace(/^https?:\/\/[^/]+/, "")}>reset your password</Link>.
          </p>
        )}
        <Link to="/login">Back to log in</Link>
      </div>
    );
  }

  return (
    <div className="form-page">
      <h1>Forgot password</h1>
      <p className="form-subtitle">We'll email you a link to reset it.</p>
      {formError && <div className="form-error-banner">{formError}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
          {submitting ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="form-links">
        <Link to="/login">Back to log in</Link>
      </p>
    </div>
  );
}

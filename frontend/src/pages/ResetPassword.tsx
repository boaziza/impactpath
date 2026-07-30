import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../api/auth";
import type { ApiError } from "../api/types";
import { checkPasswordPolicy } from "../lib/validation";

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    const passwordCheck = checkPasswordPolicy(password);
    if (!passwordCheck.valid) errors.password = `Password needs ${passwordCheck.reasons.join(", ")}.`;
    if (password !== confirmPassword) errors.confirmPassword = "Passwords don't match.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!token) {
      setFormError("This reset link is missing a token. Request a new one.");
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      navigate("/login");
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message ?? "This reset link is invalid or has expired.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h1>Reset password</h1>
      {formError && <div className="form-error-banner">{formError}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="password-hint"
          />
          <span id="password-hint" className="field-hint">
            At least 8 characters, including 1 uppercase letter and 1 number.
          </span>
          {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
        </div>
        <div className="field">
          <label htmlFor="confirmPassword">Confirm new password</label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          {fieldErrors.confirmPassword && (
            <span className="field-error">{fieldErrors.confirmPassword}</span>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
          {submitting ? "Resetting…" : "Reset password"}
        </button>
      </form>
      <p className="form-links">
        <Link to="/login">Back to log in</Link>
      </p>
    </div>
  );
}

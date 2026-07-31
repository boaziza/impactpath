import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/auth";
import type { ApiError } from "../api/types";
import { STAFF_EMAIL_DOMAIN, checkPasswordPolicy, isStaffEmail } from "../lib/validation";

export function RegisterStaff() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!fullName.trim()) errors.fullName = "Full name is required.";
    if (!email.trim()) errors.email = "Email is required.";
    else if (!isStaffEmail(email))
      errors.email = `Staff must register with a ${STAFF_EMAIL_DOMAIN} email address.`;
    const passwordCheck = checkPasswordPolicy(password);
    if (!passwordCheck.valid)
      errors.password = `Password needs ${passwordCheck.reasons.join(", ")}.`;
    return errors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await authApi.registerStaff({ fullName, email, password });
      navigate("/register/success", { state: { email, message: res.message, verifyUrl: res.verifyUrl } });
    } catch (err) {
      const apiErr = err as ApiError;
      setFormError(apiErr.message);
      if (apiErr.fieldErrors) setFieldErrors(apiErr.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h1>Staff registration</h1>
      <p className="form-subtitle">
        For University career services staff. Your account needs approval from an existing administrator
        before you can access admin tools.
      </p>
      {formError && <div className="form-error-banner">{formError}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={!!fieldErrors.fullName}
            aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
          />
          {fieldErrors.fullName && (
            <span id="fullName-error" className="field-error">
              {fieldErrors.fullName}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="email">Staff email</label>
          <input
            id="email"
            type="email"
            placeholder={`you${STAFF_EMAIL_DOMAIN}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
          {fieldErrors.email && (
            <span id="email-error" className="field-error">
              {fieldErrors.email}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!fieldErrors.password}
            aria-describedby="password-hint"
          />
          <span id="password-hint" className="field-hint">
            At least 8 characters, including 1 uppercase letter and 1 number.
          </span>
          {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="form-links">
        <Link to="/register">Back</Link>
        <Link to="/login">Already have an account?</Link>
      </p>
    </div>
  );
}

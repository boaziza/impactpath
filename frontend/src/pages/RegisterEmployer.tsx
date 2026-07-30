import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/auth";
import type { ApiError } from "../api/types";
import { checkPasswordPolicy, isValidEmail } from "../lib/validation";

export function RegisterEmployer() {
  const navigate = useNavigate();
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [sector, setSector] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!companyName.trim()) errors.companyName = "Company name is required.";
    if (!email.trim() || !isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (!sector.trim()) errors.sector = "Sector is required.";
    if (!description.trim()) errors.description = "A short description helps students recognize you.";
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
      const res = await authApi.registerEmployer({ companyName, email, sector, description, password });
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
      <h1>Employer registration</h1>
      <p className="form-subtitle">Tell us about your organization.</p>
      {formError && <div className="form-error-banner">{formError}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="companyName">Company name</label>
          <input
            id="companyName"
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            aria-invalid={!!fieldErrors.companyName}
          />
          {fieldErrors.companyName && <span className="field-error">{fieldErrors.companyName}</span>}
        </div>
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!fieldErrors.email}
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
        </div>
        <div className="field">
          <label htmlFor="sector">Sector</label>
          <input
            id="sector"
            type="text"
            placeholder="e.g. FinTech"
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            aria-invalid={!!fieldErrors.sector}
          />
          {fieldErrors.sector && <span className="field-error">{fieldErrors.sector}</span>}
        </div>
        <div className="field">
          <label htmlFor="description">Company description</label>
          <textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={!!fieldErrors.description}
          />
          {fieldErrors.description && <span className="field-error">{fieldErrors.description}</span>}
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
          {submitting ? "Submitting…" : "Create employer account"}
        </button>
      </form>
      <p className="form-links">
        <Link to="/register">Back</Link>
        <Link to="/login">Already have an account?</Link>
      </p>
    </div>
  );
}

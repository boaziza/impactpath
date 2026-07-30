import { Link, useLocation } from "react-router-dom";

export function RegisterSuccess() {
  const location = useLocation();
  const state = (location.state as { email?: string; message?: string; verifyUrl?: string } | null) ?? {};
  const { email, message, verifyUrl } = state;

  // If the server still requires email verification, its message mentions it.
  const needsVerify = !!message && /verify/i.test(message);

  return (
    <div className="form-page">
      <h1>Account created</h1>
      <div className="form-success-banner">
        {message ?? `Your account${email ? ` for ${email}` : ""} has been created.`}
      </div>

      {needsVerify && verifyUrl && (
        <p className="field-hint">
          No email server is configured for this prototype, so use this verification link directly:{" "}
          <a href={verifyUrl}>verify your email</a>.
        </p>
      )}

      <Link to="/login" className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
        Continue to log in
      </Link>
    </div>
  );
}

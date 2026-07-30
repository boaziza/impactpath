import { Link, useLocation } from "react-router-dom";

export function RegisterSuccess() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="form-page">
      <h1>Check your email</h1>
      <div className="form-success-banner">
        We've sent a verification link{email ? ` to ${email}` : ""}. Your account stays inactive until
        you verify your email.
      </div>
      <p className="field-hint">
        Didn't get it? Check your spam folder, or{" "}
        <Link to="/login">log in</Link> once you've verified.
      </p>
    </div>
  );
}

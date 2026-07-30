import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "../api/auth";
import type { ApiError } from "../api/types";

type Status = "verifying" | "success" | "error";

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<Status>("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing a token.");
      return;
    }
    let cancelled = false;
    authApi
      .verifyEmail(token)
      .then((res) => {
        if (cancelled) return;
        setStatus("success");
        setMessage(res.message ?? "Your email has been verified.");
      })
      .catch((err: ApiError) => {
        if (cancelled) return;
        setStatus("error");
        setMessage(err.message ?? "This verification link is invalid or has expired.");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="form-page">
      <h1>Email verification</h1>
      {status === "verifying" && <p>Verifying your email…</p>}
      {status === "success" && (
        <>
          <div className="form-success-banner">{message}</div>
          <Link to="/login" className="btn btn-primary">
            Continue to log in
          </Link>
        </>
      )}
      {status === "error" && (
        <>
          <div className="form-error-banner">{message}</div>
          <Link to="/register">Back to registration</Link>
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { applicationsApi } from "../api/applications";
import type { ApiError, StudentApplication } from "../api/types";

function formatStatus(s: string) {
  return s.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

export function MyApplications() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [apps, setApps] = useState<StudentApplication[]>([]);

  useEffect(() => {
    let cancelled = false;
    applicationsApi
      .mine()
      .then((data) => !cancelled && setApps(data))
      .catch((err) => !cancelled && setError((err as ApiError).message ?? "Couldn't load your applications."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My applications</h1>
          <p>Track the status of every opportunity you've applied to.</p>
        </div>
        <Link to="/matches" className="btn btn-secondary">Browse opportunities</Link>
      </div>

      {loading && <p>Loading your applications…</p>}
      {error && <div className="form-error-banner">{error}</div>}
      {!loading && !error && apps.length === 0 && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            You haven't applied to anything yet. Head to your <Link to="/matches">matched opportunities</Link> to get started.
          </p>
        </div>
      )}

      {apps.length > 0 && (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Opportunity</th>
                <th>Company</th>
                <th>Type</th>
                <th>Applied</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((a) => (
                <tr key={a.applicationId}>
                  <td>{a.opportunityTitle}</td>
                  <td>{a.companyName}</td>
                  <td>{a.type.replace("_", "-").toLowerCase()}</td>
                  <td>{new Date(a.submittedAt).toLocaleDateString()}</td>
                  <td><span className={`status-badge status-${a.status}`}>{formatStatus(a.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

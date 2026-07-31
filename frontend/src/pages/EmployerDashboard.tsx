import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { opportunitiesApi } from "../api/opportunities";
import type { ApiError, Opportunity } from "../api/types";

function formatStatus(s: string) {
  return s.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

export function EmployerDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    setLoading(true);
    opportunitiesApi
      .mine()
      .then(setOpps)
      .catch((err) => setError((err as ApiError).message ?? "Couldn't load your opportunities."))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function deactivate(id: string) {
    setBusyId(id);
    try {
      await opportunitiesApi.deactivate(id);
      setOpps((prev) => prev.map((o) => (o.opportunityId === id ? { ...o, status: "CLOSED" } : o)));
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  const hasUnderReview = opps.some((o) => o.status === "UNDER_REVIEW");

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Employer dashboard</h1>
          <p>Post opportunities and review applicants matched on mission alignment.</p>
        </div>
        <Link to="/employer/post" className="btn btn-primary">Post an opportunity</Link>
      </div>

      {hasUnderReview && (
        <div className="form-success-banner">
          Some of your postings are <strong>under review</strong>. New organisations are verified by University career
          services before their opportunities go live to students.
        </div>
      )}

      {loading && <p>Loading your opportunities…</p>}
      {error && <div className="form-error-banner">{error}</div>}
      {!loading && !error && opps.length === 0 && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            You haven't posted any opportunities yet. <Link to="/employer/post">Post your first one</Link>.
          </p>
        </div>
      )}

      <div className="opp-list">
        {opps.map((o) => (
          <article className="card opp-card" key={o.opportunityId}>
            <div className="opp-top">
              <div>
                <h3>{o.title}</h3>
                <div className="opp-company">
                  {o.type.replace("_", "-").toLowerCase()} · {o.location.toLowerCase()}
                  {o.deadline ? ` · closes ${new Date(o.deadline).toLocaleDateString()}` : ""}
                </div>
              </div>
              <span className={`status-badge status-${o.status}`}>{formatStatus(o.status)}</span>
            </div>
            <div className="opp-meta">
              {o.sectors.map((s) => (
                <span className="tag" key={s.sectorId}>{s.name}</span>
              ))}
            </div>
            <div className="row">
              <Link to={`/employer/opportunities/${o.opportunityId}`} className="btn btn-secondary">
                View applicants ({o.applicantCount ?? 0})
              </Link>
              <Link to={`/employer/post?edit=${o.opportunityId}`} className="btn btn-secondary">Edit</Link>
              {o.status !== "CLOSED" && (
                <button className="btn btn-secondary" disabled={busyId === o.opportunityId} onClick={() => deactivate(o.opportunityId)}>
                  {busyId === o.opportunityId ? "Closing…" : "Deactivate"}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

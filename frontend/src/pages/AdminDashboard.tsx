import { useEffect, useState } from "react";
import { adminApi } from "../api/admin";
import type { AdminAnalytics, AdminListing, ApiError, PendingEmployer, PendingStaff } from "../api/types";

function formatStatus(s: string) {
  return s.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [pending, setPending] = useState<PendingEmployer[]>([]);
  const [pendingStaff, setPendingStaff] = useState<PendingStaff[]>([]);
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);

  function loadAll() {
    setLoading(true);
    Promise.all([adminApi.analytics(), adminApi.pendingEmployers(), adminApi.pendingStaff(), adminApi.listings()])
      .then(([a, p, s, l]) => {
        setAnalytics(a);
        setPending(p);
        setPendingStaff(s);
        setListings(l);
      })
      .catch((err) => setError((err as ApiError).message ?? "Couldn't load the dashboard."))
      .finally(() => setLoading(false));
  }

  useEffect(loadAll, []);

  async function decide(id: string, approve: boolean) {
    setBusyId(id);
    try {
      await adminApi.decideEmployer(id, approve);
      setPending((prev) => prev.filter((e) => e.employerId !== id));
      const a = await adminApi.analytics();
      setAnalytics(a);
      const l = await adminApi.listings();
      setListings(l);
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  async function decideStaff(id: string, approve: boolean) {
    setBusyId(id);
    try {
      await adminApi.decideStaff(id, approve);
      setPendingStaff((prev) => prev.filter((s) => s.userId !== id));
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  async function removeListing(id: string) {
    setBusyId(id);
    try {
      await adminApi.removeListing(id);
      setListings((prev) => prev.filter((o) => o.opportunityId !== id));
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  async function exportCsv() {
    setReportBusy(true);
    try {
      await adminApi.downloadReport();
    } catch {
      /* ignore */
    } finally {
      setReportBusy(false);
    }
  }

  if (loading) return <p>Loading dashboard…</p>;
  if (error) return <div className="form-error-banner">{error}</div>;

  const stats: { label: string; value: number | string }[] = analytics
    ? [
        { label: "Students", value: analytics.students },
        { label: "Employers", value: analytics.employers },
        { label: "Active opportunities", value: analytics.activeOpportunities },
        { label: "Applications", value: analytics.totalApplications },
        { label: "Placements", value: analytics.placements },
        { label: "Match rate", value: `${analytics.matchRate}%` },
      ]
    : [];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Admin dashboard</h1>
          <p>University career services — verify employers, moderate listings, and export reports.</p>
        </div>
        <button className="btn btn-primary" onClick={exportCsv} disabled={reportBusy}>
          {reportBusy ? "Preparing…" : "Export applications (CSV)"}
        </button>
      </div>

      <div className="stats-grid">
        {stats.map((s) => (
          <div className="card stat-card" key={s.label}>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <h2 className="section-title">Employers awaiting verification</h2>
      {pending.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No employers pending verification.</p></div>
      ) : (
        <div className="opp-list">
          {pending.map((e) => (
            <article className="card opp-card" key={e.employerId}>
              <div className="opp-top">
                <div>
                  <h3>{e.companyName}</h3>
                  <div className="opp-company">{e.email} · {e.sector}</div>
                </div>
              </div>
              {e.description && <p className="muted" style={{ margin: 0 }}>{e.description}</p>}
              <div className="row">
                <button className="btn btn-primary" disabled={busyId === e.employerId} onClick={() => decide(e.employerId, true)}>
                  {busyId === e.employerId ? "Working…" : "Approve"}
                </button>
                <button className="btn btn-secondary" disabled={busyId === e.employerId} onClick={() => decide(e.employerId, false)}>
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <hr className="section-divider" />

      <h2 className="section-title" style={{ marginTop: 0 }}>Staff awaiting approval</h2>
      {pendingStaff.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No staff accounts pending approval.</p></div>
      ) : (
        <div className="opp-list">
          {pendingStaff.map((s) => (
            <article className="card opp-card" key={s.userId}>
              <div className="opp-top">
                <div>
                  <h3>{s.fullName}</h3>
                  <div className="opp-company">{s.email}</div>
                </div>
              </div>
              <div className="row">
                <button className="btn btn-primary" disabled={busyId === s.userId} onClick={() => decideStaff(s.userId, true)}>
                  {busyId === s.userId ? "Working…" : "Approve"}
                </button>
                <button className="btn btn-secondary" disabled={busyId === s.userId} onClick={() => decideStaff(s.userId, false)}>
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <hr className="section-divider" />

      <h2 className="section-title" style={{ marginTop: 0 }}>All listings (moderation)</h2>
      {listings.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No listings.</p></div>
      ) : (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Company</th>
                <th>Type</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {listings.map((o) => (
                <tr key={o.opportunityId}>
                  <td>{o.title}</td>
                  <td>{o.companyName}</td>
                  <td>{o.type.replace("_", "-").toLowerCase()}</td>
                  <td><span className={`status-badge status-${o.status}`}>{formatStatus(o.status)}</span></td>
                  <td>
                    <button className="btn btn-secondary" disabled={busyId === o.opportunityId} onClick={() => removeListing(o.opportunityId)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

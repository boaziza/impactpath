import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { opportunitiesApi } from "../api/opportunities";
import { applicationsApi } from "../api/applications";
import type { ApiError, AppStatus, EmployerApplication, Opportunity, RankedStudent } from "../api/types";

const STATUSES: AppStatus[] = ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED"];

function formatStatus(s: string) {
  return s.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}
function scoreClass(score: number) {
  if (score >= 70) return "score-badge";
  if (score >= 45) return "score-badge mid";
  return "score-badge low";
}

export function OpportunityApplicants() {
  const { id = "" } = useParams();
  const [opp, setOpp] = useState<Opportunity | null>(null);
  const [apps, setApps] = useState<EmployerApplication[]>([]);
  const [ranked, setRanked] = useState<RankedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([opportunitiesApi.get(id), opportunitiesApi.applications(id), opportunitiesApi.rankedStudents(id)])
      .then(([o, a, r]) => {
        if (cancelled) return;
        setOpp(o);
        setApps(a);
        setRanked(r);
      })
      .catch((err) => !cancelled && setError((err as ApiError).message ?? "Couldn't load this opportunity."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function changeStatus(applicationId: string, status: AppStatus) {
    setBusyId(applicationId);
    try {
      await applicationsApi.updateStatus(applicationId, status);
      setApps((prev) => prev.map((a) => (a.applicationId === applicationId ? { ...a, status } : a)));
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p>Loading…</p>;
  if (error) return <div className="form-error-banner">{error}</div>;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{opp?.title}</h1>
          <p>{apps.length} applicant{apps.length === 1 ? "" : "s"} · review and update their status.</p>
        </div>
        <Link to="/employer" className="btn btn-secondary">Back to dashboard</Link>
      </div>

      <h2 className="section-title" style={{ marginTop: 0 }}>Applicants</h2>
      {apps.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No applications yet.</p></div>
      ) : (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Profile</th>
                <th>Cover note</th>
                <th>Status</th>
                <th>Update</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((a) => (
                <tr key={a.applicationId}>
                  <td>{a.fullName}</td>
                  <td>{a.profileCompleteness}%</td>
                  <td style={{ maxWidth: 280 }}>{a.coverNote || <span className="muted">—</span>}</td>
                  <td><span className={`status-badge status-${a.status}`}>{formatStatus(a.status)}</span></td>
                  <td>
                    <select
                      aria-label={`Update status for ${a.fullName}`}
                      value={a.status}
                      disabled={busyId === a.applicationId}
                      onChange={(e) => changeStatus(a.applicationId, e.target.value as AppStatus)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{formatStatus(s)}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <hr className="section-divider" />

      <h2 className="section-title" style={{ marginTop: 0 }}>Best-matched students</h2>
      <p className="muted" style={{ marginTop: "-0.5rem" }}>
        Ranked by mission alignment with this opportunity — including students who haven't applied yet.
      </p>
      <div className="opp-list">
        {ranked.map((s) => (
          <div className="card opp-card" key={s.studentId}>
            <div className="opp-top">
              <div>
                <h3 style={{ fontSize: "1rem" }}>{s.fullName || "Student"}</h3>
                <div className="opp-company">Profile {s.profileCompleteness}% complete</div>
              </div>
              <div className={scoreClass(s.matchScore)}>{s.matchScore}%<small>match</small></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

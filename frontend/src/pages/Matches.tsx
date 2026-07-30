import { useEffect, useState } from "react";
import { matchesApi, type MatchFilters } from "../api/matches";
import { taxonomyApi } from "../api/students";
import { applicationsApi } from "../api/applications";
import type { ApiError, ImpactSector, Match } from "../api/types";

function scoreClass(score: number) {
  if (score >= 70) return "score-badge";
  if (score >= 45) return "score-badge mid";
  return "score-badge low";
}

export function Matches() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [sectors, setSectors] = useState<ImpactSector[]>([]);
  const [filters, setFilters] = useState<MatchFilters>({});

  // per-opportunity apply UI state
  const [openApply, setOpenApply] = useState<string | null>(null);
  const [coverNote, setCoverNote] = useState("");
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyMsg, setApplyMsg] = useState<{ id: string; text: string; ok: boolean } | null>(null);

  useEffect(() => {
    taxonomyApi.getSectors().then(setSectors).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    matchesApi
      .list(filters)
      .then((data) => {
        if (!cancelled) setMatches(data);
      })
      .catch((err) => {
        if (!cancelled) setError((err as ApiError).message ?? "Couldn't load your matches.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters]);

  function updateFilter(patch: Partial<MatchFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
  }

  async function submitApply(oppId: string) {
    setApplyBusy(true);
    setApplyMsg(null);
    try {
      await applicationsApi.apply(oppId, coverNote);
      setMatches((prev) =>
        prev.map((m) => (m.opportunity.opportunityId === oppId ? { ...m, applied: true } : m))
      );
      setOpenApply(null);
      setCoverNote("");
      setApplyMsg({ id: oppId, text: "Application submitted.", ok: true });
    } catch (err) {
      setApplyMsg({ id: oppId, text: (err as ApiError).message ?? "Couldn't apply.", ok: false });
    } finally {
      setApplyBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Matched opportunities</h1>
          <p>Ranked by how well each role aligns with your mission, sectors, and skills.</p>
        </div>
      </div>

      <div className="filters">
        <div className="field">
          <label htmlFor="f-sector">Sector</label>
          <select
            id="f-sector"
            value={filters.sector ?? ""}
            onChange={(e) => updateFilter({ sector: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">All sectors</option>
            {sectors.map((s) => (
              <option key={s.sectorId} value={s.sectorId}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-type">Type</label>
          <select id="f-type" value={filters.type ?? ""} onChange={(e) => updateFilter({ type: e.target.value || undefined })}>
            <option value="">All types</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="PART_TIME">Part-time</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-location">Location</label>
          <select id="f-location" value={filters.location ?? ""} onChange={(e) => updateFilter({ location: e.target.value || undefined })}>
            <option value="">Any location</option>
            <option value="ONSITE">On-site</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-min">Min. match</label>
          <select id="f-min" value={filters.minScore ?? ""} onChange={(e) => updateFilter({ minScore: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">Any score</option>
            <option value="70">70%+</option>
            <option value="50">50%+</option>
            <option value="25">25%+</option>
          </select>
        </div>
      </div>

      {loading && <p>Finding your best matches…</p>}
      {error && <div className="form-error-banner">{error}</div>}
      {!loading && !error && matches.length === 0 && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            No opportunities match these filters yet. Try widening them, or make sure your{" "}
            <a href="/profile">mission profile</a> is complete so we can match you well.
          </p>
        </div>
      )}

      <div className="opp-list">
        {matches.map(({ opportunity: o, matchScore, applied }) => (
          <article className="card opp-card" key={o.opportunityId}>
            <div className="opp-top">
              <div>
                <h3>{o.title}</h3>
                <div className="opp-company">{o.companyName}</div>
              </div>
              <div className={scoreClass(matchScore)}>
                {matchScore}%<small>match</small>
              </div>
            </div>
            <p className="muted" style={{ margin: 0 }}>{o.description}</p>
            <div className="opp-meta">
              <span className="tag">{o.type.replace("_", "-").toLowerCase()}</span>
              <span className="tag">{o.location.toLowerCase()}</span>
              {o.compensation && <span className="tag">{o.compensation}</span>}
              {o.sectors.map((s) => (
                <span className="tag" key={s.sectorId}>{s.name}</span>
              ))}
            </div>

            {applyMsg?.id === o.opportunityId && (
              <div className={applyMsg.ok ? "form-success-banner" : "form-error-banner"} style={{ margin: 0 }}>
                {applyMsg.text}
              </div>
            )}

            {applied ? (
              <div><span className="status-badge status-SUBMITTED">Applied</span></div>
            ) : openApply === o.opportunityId ? (
              <div className="stack">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={`cn-${o.opportunityId}`}>Cover note (optional, up to 500 words)</label>
                  <textarea
                    id={`cn-${o.opportunityId}`}
                    rows={3}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Why are you a great fit for this role?"
                  />
                </div>
                <div className="row">
                  <button className="btn btn-primary" disabled={applyBusy} onClick={() => submitApply(o.opportunityId)}>
                    {applyBusy ? "Submitting…" : "Submit application"}
                  </button>
                  <button className="btn btn-secondary" disabled={applyBusy} onClick={() => { setOpenApply(null); setCoverNote(""); }}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button className="btn btn-primary" onClick={() => { setOpenApply(o.opportunityId); setCoverNote(""); setApplyMsg(null); }}>
                  Apply
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

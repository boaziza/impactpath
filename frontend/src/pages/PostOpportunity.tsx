import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { opportunitiesApi, type OpportunityPayload } from "../api/opportunities";
import { taxonomyApi } from "../api/students";
import type { ApiError, ImpactSector, Skill } from "../api/types";

export function PostOpportunity() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editId = params.get("edit");

  const [sectors, setSectors] = useState<ImpactSector[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(!!editId);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [missionTags, setMissionTags] = useState("");
  const [type, setType] = useState("INTERNSHIP");
  const [location, setLocation] = useState("REMOTE");
  const [compensation, setCompensation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [sectorIds, setSectorIds] = useState<number[]>([]);
  const [skillIds, setSkillIds] = useState<number[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([taxonomyApi.getSectors(), taxonomyApi.getSkills()])
      .then(([sec, sk]) => {
        setSectors(sec);
        setSkills(sk);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editId) return;
    opportunitiesApi
      .get(editId)
      .then((o) => {
        setTitle(o.title);
        setDescription(o.description);
        setMissionTags(o.missionTags);
        setType(o.type);
        setLocation(o.location);
        setCompensation(o.compensation);
        setDeadline(o.deadline ?? "");
        setSectorIds(o.sectors.map((s) => s.sectorId));
        setSkillIds(o.skills.map((s) => s.skillId));
      })
      .catch((err) => setError((err as ApiError).message ?? "Couldn't load that opportunity."))
      .finally(() => setLoading(false));
  }, [editId]);

  const availableSkills = useMemo(() => skills, [skills]);

  function toggle(list: number[], setList: (v: number[]) => void, id: number, max?: number) {
    if (list.includes(id)) setList(list.filter((x) => x !== id));
    else if (!max || list.length < max) setList([...list, id]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Title is required.");
    if (sectorIds.length < 1) return setError("Tag at least 1 impact sector.");

    const payload: OpportunityPayload = {
      title,
      description,
      missionTags,
      type,
      location,
      compensation,
      deadline: deadline || null,
      sectorIds,
      skillIds,
    };
    setSaving(true);
    try {
      if (editId) await opportunitiesApi.update(editId, payload);
      else await opportunitiesApi.create(payload);
      navigate("/employer");
    } catch (err) {
      setError((err as ApiError).message ?? "Couldn't save the opportunity.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Loading…</p>;

  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      <div className="page-head">
        <div>
          <h1>{editId ? "Edit opportunity" : "Post an opportunity"}</h1>
          <p>Tag it with impact sectors and skills so we can match the right students.</p>
        </div>
      </div>

      {error && <div className="form-error-banner">{error}</div>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="title">Title</label>
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea id="description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="missionTags">Mission alignment tags</label>
          <input
            id="missionTags"
            value={missionTags}
            onChange={(e) => setMissionTags(e.target.value)}
            placeholder="e.g. climate, sustainable agriculture, data for good"
          />
          <span className="field-hint">Comma-separated themes. Used by the matching engine (40% of the score).</span>
        </div>

        <div className="row">
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="type">Type</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="INTERNSHIP">Internship</option>
              <option value="FULL_TIME">Full-time</option>
              <option value="PART_TIME">Part-time</option>
            </select>
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="location">Location</label>
            <select id="location" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="ONSITE">On-site</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>
        </div>

        <div className="row">
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="compensation">Compensation</label>
            <input id="compensation" value={compensation} onChange={(e) => setCompensation(e.target.value)} placeholder="e.g. $800/month stipend" />
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="deadline">Application deadline</label>
            <input id="deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>

        <h2 className="section-title">Impact sectors (choose 1+)</h2>
        <div className="chip-group">
          {sectors.map((s) => (
            <button
              type="button"
              key={s.sectorId}
              className={`chip${sectorIds.includes(s.sectorId) ? " selected" : ""}`}
              aria-pressed={sectorIds.includes(s.sectorId)}
              onClick={() => toggle(sectorIds, setSectorIds, s.sectorId)}
            >
              {s.name}
            </button>
          ))}
        </div>

        <h2 className="section-title">Required skills</h2>
        <div className="chip-group">
          {availableSkills.map((s) => (
            <button
              type="button"
              key={s.skillId}
              className={`chip${skillIds.includes(s.skillId) ? " selected" : ""}`}
              aria-pressed={skillIds.includes(s.skillId)}
              onClick={() => toggle(skillIds, setSkillIds, s.skillId)}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="row" style={{ marginTop: "1.5rem" }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : editId ? "Save changes" : "Post opportunity"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate("/employer")}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

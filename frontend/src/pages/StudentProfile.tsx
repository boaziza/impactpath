import { type FormEvent, useEffect, useMemo, useState } from "react";
import { studentsApi, taxonomyApi } from "../api/students";
import type { ApiError, ImpactSector, Proficiency, Skill, StudentProfile as StudentProfileData } from "../api/types";
import { countWords } from "../lib/validation";
import "./StudentProfile.css";

const MAX_SECTORS = 3;
const MIN_WORDS = 50;
const MAX_WORDS = 300;
const PROFICIENCIES: Proficiency[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

interface SelectedSkill {
  skillId: number;
  name: string;
  proficiency: Proficiency;
}

export function StudentProfile() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [allSectors, setAllSectors] = useState<ImpactSector[]>([]);
  const [allSkills, setAllSkills] = useState<Skill[]>([]);

  const [fullName, setFullName] = useState("");
  const [missionStatement, setMissionStatement] = useState("");
  const [sectorIds, setSectorIds] = useState<number[]>([]);
  const [skills, setSkills] = useState<SelectedSkill[]>([]);
  const [skillToAdd, setSkillToAdd] = useState<string>("");
  const [locationPreference, setLocationPreference] =
    useState<StudentProfileData["locationPreference"]>("ANY");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [completeness, setCompleteness] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [profile, sectors, skillsTaxonomy] = await Promise.all([
          studentsApi.getMe(),
          taxonomyApi.getSectors(),
          taxonomyApi.getSkills(),
        ]);
        if (cancelled) return;
        setFullName(profile.fullName ?? "");
        setMissionStatement(profile.missionStatement ?? "");
        setSectorIds(profile.sectors?.map((s) => s.sectorId) ?? []);
        setSkills(
          profile.skills?.map((s) => ({
            skillId: s.skillId,
            name: s.name,
            proficiency: s.proficiency,
          })) ?? [],
        );
        setLocationPreference(profile.locationPreference ?? "ANY");
        setPortfolioUrl(profile.portfolioUrl ?? "");
        setGithubUrl(profile.githubUrl ?? "");
        setLinkedinUrl(profile.linkedinUrl ?? "");
        setCompleteness(profile.profileCompleteness ?? 0);
        setAllSectors(sectors);
        setAllSkills(skillsTaxonomy);
      } catch (err) {
        if (cancelled) return;
        setLoadError((err as ApiError).message ?? "Couldn't load your profile.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const missionWordCount = useMemo(() => countWords(missionStatement), [missionStatement]);
  const missionWordCountValid = missionWordCount >= MIN_WORDS && missionWordCount <= MAX_WORDS;

  const availableSkills = allSkills.filter((s) => !skills.some((sel) => sel.skillId === s.skillId));

  function toggleSector(sectorId: number) {
    setSectorIds((prev) => {
      if (prev.includes(sectorId)) return prev.filter((id) => id !== sectorId);
      if (prev.length >= MAX_SECTORS) return prev;
      return [...prev, sectorId];
    });
  }

  function addSkill() {
    if (!skillToAdd) return;
    const skill = allSkills.find((s) => s.skillId === Number(skillToAdd));
    if (!skill) return;
    setSkills((prev) => [...prev, { skillId: skill.skillId, name: skill.name, proficiency: "BEGINNER" }]);
    setSkillToAdd("");
  }

  function removeSkill(skillId: number) {
    setSkills((prev) => prev.filter((s) => s.skillId !== skillId));
  }

  function updateSkillProficiency(skillId: number, proficiency: Proficiency) {
    setSkills((prev) => prev.map((s) => (s.skillId === skillId ? { ...s, proficiency } : s)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaveSuccess(false);

    if (!fullName.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!missionWordCountValid) {
      setFormError(`Mission statement must be between ${MIN_WORDS} and ${MAX_WORDS} words.`);
      return;
    }
    if (sectorIds.length < 1) {
      setFormError("Select at least 1 impact sector (up to 3).");
      return;
    }

    setSaving(true);
    try {
      const updated = await studentsApi.updateMe({
        fullName,
        missionStatement,
        sectorIds,
        skills: skills.map((s) => ({ skillId: s.skillId, proficiency: s.proficiency })),
        locationPreference,
        portfolioUrl: portfolioUrl || undefined,
        githubUrl: githubUrl || undefined,
        linkedinUrl: linkedinUrl || undefined,
      });
      setCompleteness(updated.profileCompleteness ?? completeness);
      setSaveSuccess(true);
    } catch (err) {
      setFormError((err as ApiError).message ?? "Couldn't save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Loading your profile…</p>;
  if (loadError) return <div className="form-error-banner">{loadError}</div>;

  return (
    <div className="profile-page">
      <div>
        <h1>My mission profile</h1>
        <p style={{ color: "var(--color-text-muted)", marginBottom: "1.5rem" }}>
          This is what employers and the matching engine see. Keep it current.
        </p>

        {formError && <div className="form-error-banner">{formError}</div>}
        {saveSuccess && <div className="form-success-banner">Profile saved.</div>}

        <form onSubmit={handleSubmit} noValidate>
          <h2 className="section-title">Basics</h2>
          <div className="field">
            <label htmlFor="fullName">Full name</label>
            <input id="fullName" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>

          <h2 className="section-title">Mission statement</h2>
          <div className="field">
            <label htmlFor="missionStatement">
              What impact are you trying to make, and why? ({MIN_WORDS}&ndash;{MAX_WORDS} words)
            </label>
            <textarea
              id="missionStatement"
              rows={8}
              value={missionStatement}
              onChange={(e) => setMissionStatement(e.target.value)}
              aria-describedby="mission-word-count"
            />
            <span
              id="mission-word-count"
              className={missionWordCountValid ? "field-hint" : "field-error"}
            >
              {missionWordCount} / {MAX_WORDS} words (minimum {MIN_WORDS})
            </span>
          </div>

          <h2 className="section-title">Impact sectors (choose up to {MAX_SECTORS})</h2>
          <div className="field">
            <div className="chip-group" role="group" aria-label="Impact sectors">
              {allSectors.map((sector) => {
                const selected = sectorIds.includes(sector.sectorId);
                const disabled = !selected && sectorIds.length >= MAX_SECTORS;
                return (
                  <button
                    key={sector.sectorId}
                    type="button"
                    className={`chip${selected ? " selected" : ""}`}
                    aria-pressed={selected}
                    disabled={disabled}
                    onClick={() => toggleSector(sector.sectorId)}
                  >
                    {sector.name}
                  </button>
                );
              })}
            </div>
            <span className="field-hint">{sectorIds.length} / {MAX_SECTORS} selected</span>
          </div>

          <h2 className="section-title">Skills</h2>
          <div className="field">
            {skills.map((skill) => (
              <div className="skill-row" key={skill.skillId}>
                <span>{skill.name}</span>
                <select
                  aria-label={`Proficiency for ${skill.name}`}
                  value={skill.proficiency}
                  onChange={(e) => updateSkillProficiency(skill.skillId, e.target.value as Proficiency)}
                >
                  {PROFICIENCIES.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0) + p.slice(1).toLowerCase()}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove ${skill.name}`}
                  onClick={() => removeSkill(skill.skillId)}
                >
                  ✕
                </button>
              </div>
            ))}
            <div className="skill-add-row">
              <select
                aria-label="Add a skill"
                value={skillToAdd}
                onChange={(e) => setSkillToAdd(e.target.value)}
              >
                <option value="">Add a skill…</option>
                {availableSkills.map((s) => (
                  <option key={s.skillId} value={s.skillId}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-secondary" onClick={addSkill} disabled={!skillToAdd}>
                Add
              </button>
            </div>
          </div>

          <h2 className="section-title">Preferences &amp; links</h2>
          <div className="field">
            <label htmlFor="locationPreference">Location preference</label>
            <select
              id="locationPreference"
              value={locationPreference}
              onChange={(e) =>
                setLocationPreference(e.target.value as StudentProfileData["locationPreference"])
              }
            >
              <option value="ANY">No preference</option>
              <option value="ONSITE">On-site</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="portfolioUrl">Portfolio URL</label>
            <input
              id="portfolioUrl"
              type="url"
              placeholder="https://…"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="githubUrl">GitHub URL</label>
            <input
              id="githubUrl"
              type="url"
              placeholder="https://github.com/…"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="linkedinUrl">LinkedIn URL</label>
            <input
              id="linkedinUrl"
              type="url"
              placeholder="https://linkedin.com/in/…"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        </form>
      </div>

      <aside className="card completeness-card">
        <h2>Profile completeness</h2>
        <div className="completeness-score">{completeness}%</div>
        <div
          className="completeness-bar"
          role="progressbar"
          aria-valuenow={completeness}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="completeness-bar-fill" style={{ width: `${completeness}%` }} />
        </div>
        <p className="field-hint">Updates each time you save.</p>
      </aside>
    </div>
  );
}

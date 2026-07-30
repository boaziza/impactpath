import { Router } from "express";
import { dbGet, dbAll, dbRun, withTransaction, logAudit } from "../db.js";
import { requireRole } from "../auth.js";
import { ah } from "../asyncHandler.js";

const router = Router();
const MAX_SECTORS = 3;
const MIN_WORDS = 50;
const MAX_WORDS = 300;

function countWords(text) {
  const t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

function computeCompleteness(p, sectorCount, skillCount) {
  let score = 0;
  if (p.full_name && p.full_name.trim()) score += 15;
  const words = countWords(p.mission_statement);
  if (words >= MIN_WORDS && words <= MAX_WORDS) score += 30;
  else if (words > 0) score += 10;
  if (sectorCount >= 1) score += 20;
  if (skillCount >= 1) score += 20;
  if ((p.portfolio_url && p.portfolio_url.trim()) || (p.github_url && p.github_url.trim()) || (p.linkedin_url && p.linkedin_url.trim()))
    score += 15;
  return Math.min(100, score);
}

export async function getStudentProfile(studentId) {
  const p = await dbGet("SELECT * FROM student_profiles WHERE student_id = ?", [studentId]);
  if (!p) return null;
  const sectors = await dbAll(
    `SELECT s.sector_id AS "sectorId", s.name FROM student_sectors ss JOIN impact_sectors s ON s.sector_id = ss.sector_id WHERE ss.student_id = ?`,
    [studentId]
  );
  const skills = await dbAll(
    `SELECT s.skill_id AS "skillId", s.name, ss.proficiency FROM student_skills ss JOIN skills s ON s.skill_id = ss.skill_id WHERE ss.student_id = ?`,
    [studentId]
  );
  return {
    studentId: p.student_id,
    fullName: p.full_name,
    missionStatement: p.mission_statement,
    sectors,
    skills,
    locationPreference: p.location_preference,
    portfolioUrl: p.portfolio_url || undefined,
    githubUrl: p.github_url || undefined,
    linkedinUrl: p.linkedin_url || undefined,
    profileCompleteness: p.profile_completeness,
  };
}

// GET /api/students/me
router.get(
  "/me",
  requireRole("STUDENT"),
  ah(async (req, res) => {
    const profile = await getStudentProfile(req.user.user_id);
    if (!profile) return res.status(404).json({ message: "Student profile not found." });
    res.json(profile);
  })
);

// PUT /api/students/me
router.put(
  "/me",
  requireRole("STUDENT"),
  ah(async (req, res) => {
    const {
      fullName = "",
      missionStatement = "",
      sectorIds = [],
      skills = [],
      locationPreference = "ANY",
      portfolioUrl,
      githubUrl,
      linkedinUrl,
    } = req.body || {};

    if (!fullName.trim()) return res.status(400).json({ message: "Full name is required." });
    const words = countWords(missionStatement);
    if (words < MIN_WORDS || words > MAX_WORDS)
      return res.status(400).json({ message: `Mission statement must be between ${MIN_WORDS} and ${MAX_WORDS} words.` });
    if (!Array.isArray(sectorIds) || sectorIds.length < 1)
      return res.status(400).json({ message: "Select at least 1 impact sector (up to 3)." });
    if (sectorIds.length > MAX_SECTORS)
      return res.status(400).json({ message: `You can select up to ${MAX_SECTORS} impact sectors.` });
    if (!["ONSITE", "REMOTE", "HYBRID", "ANY"].includes(locationPreference))
      return res.status(400).json({ message: "Invalid location preference." });

    const studentId = req.user.user_id;

    await withTransaction(async (client) => {
      await dbRun(
        `UPDATE student_profiles SET full_name = ?, mission_statement = ?, location_preference = ?,
           portfolio_url = ?, github_url = ?, linkedin_url = ? WHERE student_id = ?`,
        [
          fullName.trim(),
          missionStatement.trim(),
          locationPreference,
          portfolioUrl?.trim() || null,
          githubUrl?.trim() || null,
          linkedinUrl?.trim() || null,
          studentId,
        ],
        client
      );

      await dbRun("DELETE FROM student_sectors WHERE student_id = ?", [studentId], client);
      for (const sid of sectorIds.slice(0, MAX_SECTORS)) {
        await dbRun(
          "INSERT INTO student_sectors (student_id, sector_id) VALUES (?,?) ON CONFLICT (student_id, sector_id) DO NOTHING",
          [studentId, Number(sid)],
          client
        );
      }

      await dbRun("DELETE FROM student_skills WHERE student_id = ?", [studentId], client);
      for (const s of skills) {
        const prof = ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(s.proficiency) ? s.proficiency : "BEGINNER";
        await dbRun(
          "INSERT INTO student_skills (student_id, skill_id, proficiency) VALUES (?,?,?) ON CONFLICT (student_id, skill_id) DO NOTHING",
          [studentId, Number(s.skillId), prof],
          client
        );
      }

      const p = await dbGet("SELECT * FROM student_profiles WHERE student_id = ?", [studentId], client);
      const completeness = computeCompleteness(p, sectorIds.length, skills.length);
      await dbRun("UPDATE student_profiles SET profile_completeness = ? WHERE student_id = ?", [completeness, studentId], client);
    });

    await logAudit(studentId, "UPDATE_PROFILE");
    res.json(await getStudentProfile(studentId));
  })
);

export default router;

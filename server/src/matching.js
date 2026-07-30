import { dbGet, dbAll, dbRun } from "./db.js";
import { randomUUID } from "node:crypto";

/*
 * Mission-alignment matching engine (SPEC §4).
 * Weighted sum -> score 0..100:
 *   - Mission keyword overlap  40%
 *   - Impact sector match      25%
 *   - Skills match             25%
 *   - Location preference      10%
 * The scorer is deliberately behind one function (scoreOpportunity) so the
 * MVP keyword-overlap approach can later be swapped for embeddings without
 * touching callers (SPEC §4 note, §9).
 */

const STOPWORDS = new Set([
  "a","an","the","and","or","but","of","to","in","on","for","with","at","by","from","as","is",
  "are","was","were","be","been","being","i","me","my","we","our","you","your","it","its","this",
  "that","these","those","so","can","will","would","use","using","help","make","want","across",
  "about","into","who","how","not","just","have","has","had","they","their","them","he","she","his",
  "her","up","down","out","over","under","more","most","some","any","all","also","than","then",
]);

function tokenize(text) {
  return new Set(
    (text || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
  );
}

function jaccardCoverage(studentSet, oppSet) {
  // How much of the opportunity's themes the student's profile covers.
  if (oppSet.size === 0) return 0;
  let hits = 0;
  for (const w of oppSet) if (studentSet.has(w)) hits++;
  return hits / oppSet.size;
}

// Loads the pieces of a student profile the scorer needs.
export async function loadStudentContext(studentId) {
  const profile = await dbGet("SELECT * FROM student_profiles WHERE student_id = ?", [studentId]);
  if (!profile) return null;
  const sectorNames = (
    await dbAll(
      `SELECT s.name FROM student_sectors ss JOIN impact_sectors s ON s.sector_id = ss.sector_id WHERE ss.student_id = ?`,
      [studentId]
    )
  ).map((r) => r.name);
  const sectorIds = (await dbAll("SELECT sector_id FROM student_sectors WHERE student_id = ?", [studentId])).map(
    (r) => r.sector_id
  );
  const skillIds = (await dbAll("SELECT skill_id FROM student_skills WHERE student_id = ?", [studentId])).map(
    (r) => r.skill_id
  );

  const missionKeywords = tokenize(profile.mission_statement + " " + sectorNames.join(" "));
  return {
    profile,
    sectorIds: new Set(sectorIds),
    skillIds: new Set(skillIds),
    missionKeywords,
    locationPreference: profile.location_preference,
  };
}

async function loadOpportunityContext(oppId) {
  const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [oppId]);
  if (!opp) return null;
  const sectorIds = (
    await dbAll("SELECT sector_id FROM opportunity_sectors WHERE opportunity_id = ?", [oppId])
  ).map((r) => r.sector_id);
  const sectorNames = (
    await dbAll(
      `SELECT s.name FROM opportunity_sectors os JOIN impact_sectors s ON s.sector_id = os.sector_id WHERE os.opportunity_id = ?`,
      [oppId]
    )
  ).map((r) => r.name);
  const skillIds = (
    await dbAll("SELECT skill_id FROM opportunity_skills WHERE opportunity_id = ?", [oppId])
  ).map((r) => r.skill_id);

  const missionKeywords = tokenize(opp.mission_tags + " " + opp.title + " " + sectorNames.join(" "));
  return { opp, sectorIds, skillIds, missionKeywords };
}

// Core scorer: student context + opportunity context -> integer 0..100.
export function scoreOpportunity(student, oppCtx) {
  // 1. Mission keyword overlap (40%)
  const mission = jaccardCoverage(student.missionKeywords, oppCtx.missionKeywords);

  // 2. Impact sector match (25%) — share of the opp's sectors the student targets
  let sector = 0;
  if (oppCtx.sectorIds.length > 0) {
    const hits = oppCtx.sectorIds.filter((id) => student.sectorIds.has(id)).length;
    sector = hits / oppCtx.sectorIds.length;
  }

  // 3. Skills match (25%) — share of the opp's required skills the student has
  let skill = 0;
  if (oppCtx.skillIds.length > 0) {
    const hits = oppCtx.skillIds.filter((id) => student.skillIds.has(id)).length;
    skill = hits / oppCtx.skillIds.length;
  } else {
    skill = 1; // no specific skills required -> not a penalty
  }

  // 4. Location preference (10%)
  let location = 0.5;
  if (student.locationPreference === "ANY") location = 1;
  else if (student.locationPreference === oppCtx.opp.location) location = 1;
  else if (oppCtx.opp.location === "HYBRID") location = 0.75;

  const score = 0.4 * mission + 0.25 * sector + 0.25 * skill + 0.1 * location;
  return Math.round(score * 100);
}

// Ranked feed for a student across ACTIVE opportunities, with optional filters.
export async function rankMatchesForStudent(studentId, filters = {}) {
  const student = await loadStudentContext(studentId);
  if (!student) return [];

  let sql = "SELECT opportunity_id FROM opportunities WHERE status = 'ACTIVE'";
  const params = [];
  if (filters.type) {
    sql += " AND type = ?";
    params.push(filters.type);
  }
  if (filters.location) {
    sql += " AND location = ?";
    params.push(filters.location);
  }
  const oppIds = (await dbAll(sql, params)).map((r) => r.opportunity_id);

  const results = [];
  for (const oppId of oppIds) {
    const oppCtx = await loadOpportunityContext(oppId);
    if (!oppCtx) continue;
    if (filters.sectorId && !oppCtx.sectorIds.includes(Number(filters.sectorId))) continue;
    const matchScore = scoreOpportunity(student, oppCtx);
    if (filters.minScore != null && matchScore < Number(filters.minScore)) continue;
    results.push({ opportunity: await hydrateOpportunity(oppCtx), matchScore });
  }
  results.sort((a, b) => b.matchScore - a.matchScore);
  return results;
}

// Ranked student list for an employer's opportunity.
export async function rankStudentsForOpportunity(oppId) {
  const oppCtx = await loadOpportunityContext(oppId);
  if (!oppCtx) return [];
  const studentIds = (await dbAll("SELECT student_id FROM student_profiles")).map((r) => r.student_id);
  const results = [];
  for (const sid of studentIds) {
    const student = await loadStudentContext(sid);
    if (!student) continue;
    const matchScore = scoreOpportunity(student, oppCtx);
    results.push({
      studentId: sid,
      fullName: student.profile.full_name,
      profileCompleteness: student.profile.profile_completeness,
      matchScore,
    });
  }
  results.sort((a, b) => b.matchScore - a.matchScore);
  return results;
}

// Called when a new ACTIVE opportunity is posted: persist matches and fire
// NEW_MATCH notifications for students scoring >= 70 (SPEC FR6.1).
export async function computeAndNotifyForNewOpportunity(oppId) {
  const oppCtx = await loadOpportunityContext(oppId);
  if (!oppCtx || oppCtx.opp.status !== "ACTIVE") return;
  const students = await dbAll("SELECT student_id FROM student_profiles");
  for (const { student_id } of students) {
    const student = await loadStudentContext(student_id);
    if (!student) continue;
    const matchScore = scoreOpportunity(student, oppCtx);
    await dbRun(
      `INSERT INTO matches (match_id, student_id, opportunity_id, match_score, computed_at)
       VALUES (?, ?, ?, ?, now())
       ON CONFLICT(student_id, opportunity_id)
       DO UPDATE SET match_score = excluded.match_score, computed_at = excluded.computed_at`,
      [randomUUID(), student_id, oppId, matchScore]
    );
    if (matchScore >= 70) {
      await dbRun(
        "INSERT INTO notifications (notification_id, user_id, type, message) VALUES (?,?,?,?)",
        [
          randomUUID(),
          student_id,
          "NEW_MATCH",
          `New opportunity '${oppCtx.opp.title}' is a strong match (${matchScore}%) for your profile.`,
        ]
      );
    }
  }
}

export async function hydrateOpportunity(oppCtx) {
  const employer = await dbGet("SELECT company_name, sector FROM employer_profiles WHERE employer_id = ?", [
    oppCtx.opp.employer_id,
  ]);
  const sectors = await dbAll(
    `SELECT s.sector_id AS "sectorId", s.name FROM opportunity_sectors os JOIN impact_sectors s ON s.sector_id = os.sector_id WHERE os.opportunity_id = ?`,
    [oppCtx.opp.opportunity_id]
  );
  const skills = await dbAll(
    `SELECT s.skill_id AS "skillId", s.name FROM opportunity_skills osk JOIN skills s ON s.skill_id = osk.skill_id WHERE osk.opportunity_id = ?`,
    [oppCtx.opp.opportunity_id]
  );
  const o = oppCtx.opp;
  return {
    opportunityId: o.opportunity_id,
    employerId: o.employer_id,
    companyName: employer?.company_name ?? "",
    title: o.title,
    description: o.description,
    missionTags: o.mission_tags,
    type: o.type,
    location: o.location,
    compensation: o.compensation,
    deadline: o.deadline,
    status: o.status,
    sectors,
    skills,
  };
}

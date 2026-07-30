import { Router } from "express";
import { randomUUID } from "node:crypto";
import { dbGet, dbAll, dbRun, withTransaction, logAudit } from "../db.js";
import { requireRole } from "../auth.js";
import { ah } from "../asyncHandler.js";
import {
  computeAndNotifyForNewOpportunity,
  rankStudentsForOpportunity,
  hydrateOpportunity,
} from "../matching.js";

const router = Router();
const TYPES = ["INTERNSHIP", "FULL_TIME", "PART_TIME"];
const LOCATIONS = ["ONSITE", "REMOTE", "HYBRID"];

async function loadOppCtx(oppId) {
  const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [oppId]);
  if (!opp) return null;
  const sectorIds = (await dbAll("SELECT sector_id FROM opportunity_sectors WHERE opportunity_id = ?", [oppId])).map(
    (r) => r.sector_id
  );
  const skillIds = (await dbAll("SELECT skill_id FROM opportunity_skills WHERE opportunity_id = ?", [oppId])).map(
    (r) => r.skill_id
  );
  return { opp, sectorIds, skillIds, missionKeywords: new Set() };
}

function validateOppBody(body) {
  const { title = "", type = "", location = "", sectorIds = [] } = body || {};
  if (!title.trim()) return "Title is required.";
  if (!TYPES.includes(type)) return "Choose a valid opportunity type.";
  if (!LOCATIONS.includes(location)) return "Choose a valid location type.";
  if (!Array.isArray(sectorIds) || sectorIds.length < 1) return "Tag at least 1 impact sector.";
  return null;
}

async function setOppSectorsSkills(oppId, sectorIds, skillIds, client) {
  await dbRun("DELETE FROM opportunity_sectors WHERE opportunity_id = ?", [oppId], client);
  for (const sid of sectorIds || []) {
    await dbRun(
      "INSERT INTO opportunity_sectors (opportunity_id, sector_id) VALUES (?,?) ON CONFLICT (opportunity_id, sector_id) DO NOTHING",
      [oppId, Number(sid)],
      client
    );
  }
  await dbRun("DELETE FROM opportunity_skills WHERE opportunity_id = ?", [oppId], client);
  for (const kid of skillIds || []) {
    await dbRun(
      "INSERT INTO opportunity_skills (opportunity_id, skill_id) VALUES (?,?) ON CONFLICT (opportunity_id, skill_id) DO NOTHING",
      [oppId, Number(kid)],
      client
    );
  }
}

// POST /api/opportunities  (employer creates)
router.post(
  "/",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const err = validateOppBody(req.body);
    if (err) return res.status(400).json({ message: err });
    const {
      title, description = "", missionTags = "", type, location,
      compensation = "", deadline = null, sectorIds = [], skillIds = [],
    } = req.body;

    const employer = await dbGet("SELECT is_approved FROM employer_profiles WHERE employer_id = ?", [req.user.user_id]);
    // First-time / unapproved employers post as UNDER_REVIEW (SPEC FR3.3)
    const status = employer && employer.is_approved ? "ACTIVE" : "UNDER_REVIEW";

    const oppId = randomUUID();
    await withTransaction(async (client) => {
      await dbRun(
        `INSERT INTO opportunities (opportunity_id, employer_id, title, description, mission_tags, type, location, compensation, deadline, status)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [oppId, req.user.user_id, title.trim(), description.trim(), missionTags.trim(), type, location, compensation.trim(), deadline || null, status],
        client
      );
      await setOppSectorsSkills(oppId, sectorIds, skillIds, client);
    });

    if (status === "ACTIVE") await computeAndNotifyForNewOpportunity(oppId);
    await logAudit(req.user.user_id, "CREATE_OPPORTUNITY", oppId);
    res.status(201).json(await hydrateOpportunity(await loadOppCtx(oppId)));
  })
);

// GET /api/opportunities/mine  (employer's own postings + applicant counts)
router.get(
  "/mine",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const rows = await dbAll(
      "SELECT opportunity_id FROM opportunities WHERE employer_id = ? ORDER BY created_at DESC",
      [req.user.user_id]
    );
    const out = [];
    for (const r of rows) {
      const opp = await hydrateOpportunity(await loadOppCtx(r.opportunity_id));
      const applicantCount = (
        await dbGet("SELECT COUNT(*) AS n FROM applications WHERE opportunity_id = ?", [r.opportunity_id])
      ).n;
      out.push({ ...opp, applicantCount });
    }
    res.json(out);
  })
);

// GET /api/opportunities/:id
router.get(
  "/:id",
  ah(async (req, res) => {
    const ctx = await loadOppCtx(req.params.id);
    if (!ctx) return res.status(404).json({ message: "Opportunity not found." });
    res.json(await hydrateOpportunity(ctx));
  })
);

// PUT /api/opportunities/:id  (owner edits, before deadline)
router.put(
  "/:id",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    if (!opp) return res.status(404).json({ message: "Opportunity not found." });
    if (opp.employer_id !== req.user.user_id) return res.status(403).json({ message: "You can only edit your own opportunities." });
    if (opp.deadline && new Date(opp.deadline) < new Date()) return res.status(400).json({ message: "This opportunity is past its deadline and can no longer be edited." });
    const err = validateOppBody(req.body);
    if (err) return res.status(400).json({ message: err });
    const {
      title, description = "", missionTags = "", type, location,
      compensation = "", deadline = null, sectorIds = [], skillIds = [],
    } = req.body;

    await withTransaction(async (client) => {
      await dbRun(
        `UPDATE opportunities SET title=?, description=?, mission_tags=?, type=?, location=?, compensation=?, deadline=? WHERE opportunity_id=?`,
        [title.trim(), description.trim(), missionTags.trim(), type, location, compensation.trim(), deadline || null, req.params.id],
        client
      );
      await setOppSectorsSkills(req.params.id, sectorIds, skillIds, client);
    });

    await logAudit(req.user.user_id, "EDIT_OPPORTUNITY", req.params.id);
    res.json(await hydrateOpportunity(await loadOppCtx(req.params.id)));
  })
);

// PATCH /api/opportunities/:id/deactivate
router.patch(
  "/:id/deactivate",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    if (!opp) return res.status(404).json({ message: "Opportunity not found." });
    if (opp.employer_id !== req.user.user_id) return res.status(403).json({ message: "You can only change your own opportunities." });
    await dbRun("UPDATE opportunities SET status = 'CLOSED' WHERE opportunity_id = ?", [req.params.id]);
    await logAudit(req.user.user_id, "DEACTIVATE_OPPORTUNITY", req.params.id);
    res.json(await hydrateOpportunity(await loadOppCtx(req.params.id)));
  })
);

// GET /api/opportunities/:id/applications  (employer review list, SPEC FR5.3)
router.get(
  "/:id/applications",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    if (!opp) return res.status(404).json({ message: "Opportunity not found." });
    if (opp.employer_id !== req.user.user_id) return res.status(403).json({ message: "You can only view applications to your own opportunities." });
    const rows = await dbAll(
      `SELECT a.application_id AS "applicationId", a.status, a.cover_note AS "coverNote", a.notes,
              a.submitted_at AS "submittedAt", a.student_id AS "studentId",
              sp.full_name AS "fullName", sp.profile_completeness AS "profileCompleteness"
       FROM applications a JOIN student_profiles sp ON sp.student_id = a.student_id
       WHERE a.opportunity_id = ? ORDER BY a.submitted_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  })
);

// GET /api/opportunities/:id/matches  (ranked students, SPEC FR4.3)
router.get(
  "/:id/matches",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    if (!opp) return res.status(404).json({ message: "Opportunity not found." });
    if (opp.employer_id !== req.user.user_id) return res.status(403).json({ message: "You can only view matches for your own opportunities." });
    res.json(await rankStudentsForOpportunity(req.params.id));
  })
);

export default router;

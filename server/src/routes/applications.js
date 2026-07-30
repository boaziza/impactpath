import { Router } from "express";
import { randomUUID } from "node:crypto";
import { dbGet, dbAll, dbRun, logAudit } from "../db.js";
import { requireRole } from "../auth.js";
import { ah } from "../asyncHandler.js";

const router = Router();
const STATUSES = ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED"];

function countWords(text) {
  const t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

// POST /api/applications  (student applies; SPEC FR5.1, sequence diagram)
router.post(
  "/",
  requireRole("STUDENT"),
  ah(async (req, res) => {
    const { opportunityId = "", coverNote = "" } = req.body || {};
    const opp = await dbGet("SELECT * FROM opportunities WHERE opportunity_id = ?", [opportunityId]);
    if (!opp) return res.status(404).json({ message: "That opportunity no longer exists." });
    if (opp.status !== "ACTIVE") return res.status(400).json({ message: "This opportunity is not accepting applications." });
    if (countWords(coverNote) > 500) return res.status(400).json({ message: "Cover note must be 500 words or fewer." });

    const dup = await dbGet("SELECT 1 FROM applications WHERE student_id = ? AND opportunity_id = ?", [
      req.user.user_id,
      opportunityId,
    ]);
    if (dup) return res.status(409).json({ message: "You have already applied to this opportunity." });

    const appId = randomUUID();
    await dbRun(
      "INSERT INTO applications (application_id, student_id, opportunity_id, status, cover_note) VALUES (?,?,?,?,?)",
      [appId, req.user.user_id, opportunityId, "SUBMITTED", (coverNote || "").trim()]
    );

    // Notify the employer (SPEC FR6.3)
    await dbRun(
      "INSERT INTO notifications (notification_id, user_id, type, message) VALUES (?,?,?,?)",
      [randomUUID(), opp.employer_id, "NEW_APPLICATION", `New application received for '${opp.title}'.`]
    );
    await logAudit(req.user.user_id, "SUBMIT_APPLICATION", appId);

    res.status(201).json({
      applicationId: appId,
      opportunityId,
      opportunityTitle: opp.title,
      status: "SUBMITTED",
    });
  })
);

// GET /api/applications/me  (student status tracking; SPEC FR5.2)
router.get(
  "/me",
  requireRole("STUDENT"),
  ah(async (req, res) => {
    const rows = await dbAll(
      `SELECT a.application_id AS "applicationId", a.status, a.cover_note AS "coverNote", a.submitted_at AS "submittedAt",
              o.opportunity_id AS "opportunityId", o.title AS "opportunityTitle", o.type, o.location,
              ep.company_name AS "companyName"
       FROM applications a
       JOIN opportunities o ON o.opportunity_id = a.opportunity_id
       JOIN employer_profiles ep ON ep.employer_id = o.employer_id
       WHERE a.student_id = ? ORDER BY a.submitted_at DESC`,
      [req.user.user_id]
    );
    res.json(rows);
  })
);

// PATCH /api/applications/:id/status  (employer updates status + notes; SPEC FR5.3)
router.patch(
  "/:id/status",
  requireRole("EMPLOYER"),
  ah(async (req, res) => {
    const { status, notes } = req.body || {};
    if (!STATUSES.includes(status)) return res.status(400).json({ message: "Invalid application status." });
    const app = await dbGet(
      `SELECT a.*, o.employer_id, o.title FROM applications a JOIN opportunities o ON o.opportunity_id = a.opportunity_id WHERE a.application_id = ?`,
      [req.params.id]
    );
    if (!app) return res.status(404).json({ message: "Application not found." });
    if (app.employer_id !== req.user.user_id) return res.status(403).json({ message: "You can only update applications to your own opportunities." });

    await dbRun("UPDATE applications SET status = ?, notes = ? WHERE application_id = ?", [
      status,
      notes ?? app.notes,
      req.params.id,
    ]);

    // Notify the student (SPEC FR6.2)
    await dbRun(
      "INSERT INTO notifications (notification_id, user_id, type, message) VALUES (?,?,?,?)",
      [
        randomUUID(),
        app.student_id,
        "APP_STATUS",
        `Your application for '${app.title}' is now: ${status.replace("_", " ").toLowerCase()}.`,
      ]
    );
    await logAudit(req.user.user_id, "UPDATE_APPLICATION_STATUS", `${req.params.id} -> ${status}`);
    res.json({ applicationId: req.params.id, status });
  })
);

export default router;

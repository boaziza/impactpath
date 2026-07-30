import { Router } from "express";
import { dbAll } from "../db.js";
import { requireRole } from "../auth.js";
import { rankMatchesForStudent } from "../matching.js";
import { ah } from "../asyncHandler.js";

const router = Router();

// GET /api/matches?sector=&location=&type=&minScore=
router.get(
  "/",
  requireRole("STUDENT"),
  ah(async (req, res) => {
    const { sector, location, type, minScore } = req.query;
    const results = await rankMatchesForStudent(req.user.user_id, {
      sectorId: sector ? Number(sector) : undefined,
      location: location || undefined,
      type: type || undefined,
      minScore: minScore != null && minScore !== "" ? Number(minScore) : undefined,
    });

    // Flag which ones the student has already applied to (so the UI can disable "Apply")
    const appliedRows = await dbAll("SELECT opportunity_id FROM applications WHERE student_id = ?", [req.user.user_id]);
    const applied = new Set(appliedRows.map((r) => r.opportunity_id));
    res.json(results.map((r) => ({ ...r, applied: applied.has(r.opportunity.opportunityId) })));
  })
);

export default router;

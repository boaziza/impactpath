import { Router } from "express";
import { randomUUID } from "node:crypto";
import { dbGet, dbAll, dbRun, logAudit } from "../db.js";
import { requireRole } from "../auth.js";
import { computeAndNotifyForNewOpportunity } from "../matching.js";
import { ah } from "../asyncHandler.js";

const router = Router();
router.use(requireRole("ADMIN"));

// GET /api/admin/analytics  (SPEC FR7.3)
router.get(
  "/analytics",
  ah(async (_req, res) => {
    const one = async (sql) => (await dbGet(sql)).n;
    const students = await one("SELECT COUNT(*) AS n FROM users WHERE role = 'STUDENT'");
    const employers = await one("SELECT COUNT(*) AS n FROM users WHERE role = 'EMPLOYER'");
    const pendingEmployers = await one("SELECT COUNT(*) AS n FROM employer_profiles WHERE is_approved = false");
    const activeOpportunities = await one("SELECT COUNT(*) AS n FROM opportunities WHERE status = 'ACTIVE'");
    const totalApplications = await one("SELECT COUNT(*) AS n FROM applications");
    const placements = await one("SELECT COUNT(*) AS n FROM applications WHERE status = 'ACCEPTED'");
    const studentsWithApps = await one("SELECT COUNT(DISTINCT student_id) AS n FROM applications");
    const matchRate = students > 0 ? Math.round((studentsWithApps / students) * 100) : 0;
    const placementRate = totalApplications > 0 ? Math.round((placements / totalApplications) * 100) : 0;

    res.json({
      students,
      employers,
      pendingEmployers,
      activeOpportunities,
      totalApplications,
      placements,
      matchRate,
      placementRate,
    });
  })
);

// GET /api/admin/employers/pending  (SPEC FR7.1)
router.get(
  "/employers/pending",
  ah(async (_req, res) => {
    const rows = await dbAll(
      `SELECT ep.employer_id AS "employerId", ep.company_name AS "companyName", ep.sector, ep.description,
              u.email, u.created_at AS "createdAt"
       FROM employer_profiles ep JOIN users u ON u.user_id = ep.employer_id
       WHERE ep.is_approved = false ORDER BY u.created_at DESC`
    );
    res.json(rows);
  })
);

// PATCH /api/admin/employers/:id  { approve: boolean }
router.patch(
  "/employers/:id",
  ah(async (req, res) => {
    const { approve } = req.body || {};
    const emp = await dbGet("SELECT * FROM employer_profiles WHERE employer_id = ?", [req.params.id]);
    if (!emp) return res.status(404).json({ message: "Employer not found." });

    if (approve) {
      await dbRun("UPDATE employer_profiles SET is_approved = true WHERE employer_id = ?", [req.params.id]);
      // Activate any of their postings that were held for review, and run matching.
      const held = await dbAll(
        "SELECT opportunity_id FROM opportunities WHERE employer_id = ? AND status = 'UNDER_REVIEW'",
        [req.params.id]
      );
      for (const { opportunity_id } of held) {
        await dbRun("UPDATE opportunities SET status = 'ACTIVE' WHERE opportunity_id = ?", [opportunity_id]);
        await computeAndNotifyForNewOpportunity(opportunity_id);
      }
      await logAudit(req.user.user_id, "APPROVE_EMPLOYER", req.params.id);
      return res.json({ employerId: req.params.id, isApproved: true });
    } else {
      // Reject: remove the employer account entirely (cascades to their postings).
      await dbRun("DELETE FROM users WHERE user_id = ?", [req.params.id]);
      await logAudit(req.user.user_id, "REJECT_EMPLOYER", req.params.id);
      return res.json({ employerId: req.params.id, isApproved: false, removed: true });
    }
  })
);

// GET /api/admin/staff/pending  (self-registered staff awaiting approval)
router.get(
  "/staff/pending",
  ah(async (_req, res) => {
    const rows = await dbAll(
      `SELECT user_id AS "userId", email, full_name AS "fullName", created_at AS "createdAt"
       FROM users WHERE role = 'ADMIN' AND is_approved = false ORDER BY created_at DESC`
    );
    res.json(rows);
  })
);

// PATCH /api/admin/staff/:id  { approve: boolean }
router.patch(
  "/staff/:id",
  ah(async (req, res) => {
    const { approve } = req.body || {};
    const staff = await dbGet("SELECT * FROM users WHERE user_id = ? AND role = 'ADMIN'", [req.params.id]);
    if (!staff) return res.status(404).json({ message: "Staff account not found." });

    if (approve) {
      await dbRun("UPDATE users SET is_approved = true WHERE user_id = ?", [req.params.id]);
      await logAudit(req.user.user_id, "APPROVE_STAFF", req.params.id);
      return res.json({ userId: req.params.id, isApproved: true });
    } else {
      await dbRun("DELETE FROM users WHERE user_id = ?", [req.params.id]);
      await logAudit(req.user.user_id, "REJECT_STAFF", req.params.id);
      return res.json({ userId: req.params.id, isApproved: false, removed: true });
    }
  })
);

// GET /api/admin/listings  (all opportunities, for moderation; SPEC FR7.2)
router.get(
  "/listings",
  ah(async (_req, res) => {
    const rows = await dbAll(
      `SELECT o.opportunity_id AS "opportunityId", o.title, o.status, o.type, o.location, o.created_at AS "createdAt",
              ep.company_name AS "companyName"
       FROM opportunities o JOIN employer_profiles ep ON ep.employer_id = o.employer_id
       ORDER BY o.created_at DESC`
    );
    res.json(rows);
  })
);

// DELETE /api/admin/listings/:id  (remove an inappropriate listing)
router.delete(
  "/listings/:id",
  ah(async (req, res) => {
    const opp = await dbGet("SELECT 1 FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    if (!opp) return res.status(404).json({ message: "Listing not found." });
    await dbRun("DELETE FROM opportunities WHERE opportunity_id = ?", [req.params.id]);
    await logAudit(req.user.user_id, "REMOVE_LISTING", req.params.id);
    res.json({ opportunityId: req.params.id, removed: true });
  })
);

// GET /api/admin/reports?from=&to=  (CSV export; SPEC FR7.4)
router.get(
  "/reports",
  ah(async (req, res) => {
    const { from, to } = req.query;
    let sql = `SELECT a.submitted_at, sp.full_name AS student, u.email AS student_email,
                      o.title AS opportunity, ep.company_name AS company, a.status
               FROM applications a
               JOIN student_profiles sp ON sp.student_id = a.student_id
               JOIN users u ON u.user_id = a.student_id
               JOIN opportunities o ON o.opportunity_id = a.opportunity_id
               JOIN employer_profiles ep ON ep.employer_id = o.employer_id`;
    const conds = [];
    const params = [];
    if (from) { conds.push("a.submitted_at >= ?"); params.push(String(from)); }
    if (to) { conds.push("a.submitted_at <= ?"); params.push(String(to) + " 23:59:59"); }
    if (conds.length) sql += " WHERE " + conds.join(" AND ");
    sql += " ORDER BY a.submitted_at DESC";
    const rows = await dbAll(sql, params);

    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["submitted_at", "student", "student_email", "opportunity", "company", "status"];
    const csv = [header.join(",")]
      .concat(rows.map((r) => header.map((h) => esc(r[h])).join(",")))
      .join("\n");

    await logAudit(req.user.user_id, "EXPORT_REPORT", `${rows.length} rows`);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="impactpath-applications.csv"`);
    res.send(csv);
  })
);

export default router;

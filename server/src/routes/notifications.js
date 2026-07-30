import { Router } from "express";
import { dbGet, dbAll, dbRun } from "../db.js";
import { requireAuth } from "../auth.js";
import { ah } from "../asyncHandler.js";

const router = Router();

// GET /api/notifications
router.get(
  "/",
  requireAuth,
  ah(async (req, res) => {
    const rows = await dbAll(
      `SELECT notification_id AS "notificationId", type, message, is_read AS "isRead", "timestamp"
       FROM notifications WHERE user_id = ? ORDER BY "timestamp" DESC LIMIT 100`,
      [req.user.user_id]
    );
    res.json(rows.map((r) => ({ ...r, isRead: !!r.isRead })));
  })
);

// PATCH /api/notifications/:id/read
router.patch(
  "/:id/read",
  requireAuth,
  ah(async (req, res) => {
    const n = await dbGet("SELECT * FROM notifications WHERE notification_id = ?", [req.params.id]);
    if (!n) return res.status(404).json({ message: "Notification not found." });
    if (n.user_id !== req.user.user_id) return res.status(403).json({ message: "Not your notification." });
    await dbRun("UPDATE notifications SET is_read = true WHERE notification_id = ?", [req.params.id]);
    res.json({ notificationId: req.params.id, isRead: true });
  })
);

export default router;

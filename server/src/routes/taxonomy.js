import { Router } from "express";
import { dbAll } from "../db.js";
import { ah } from "../asyncHandler.js";

const router = Router();

// GET /api/sectors
router.get(
  "/sectors",
  ah(async (_req, res) => {
    const rows = await dbAll('SELECT sector_id AS "sectorId", name FROM impact_sectors ORDER BY name');
    res.json(rows);
  })
);

// GET /api/skills
router.get(
  "/skills",
  ah(async (_req, res) => {
    const rows = await dbAll('SELECT skill_id AS "skillId", name FROM skills ORDER BY name');
    res.json(rows);
  })
);

export default router;

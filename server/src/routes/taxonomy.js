import { Router } from "express";
import { dbAll } from "../db.js";
import { ah } from "../asyncHandler.js";

const router = Router();

router.get("/sectors", ah(async (_req, res) => {
  res.json(await dbAll('SELECT sector_id AS "sectorId", name FROM impact_sectors ORDER BY name'));
}));

router.get("/skills", ah(async (_req, res) => {
  res.json(await dbAll('SELECT skill_id AS "skillId", name FROM skills ORDER BY name'));
}));

export default router;

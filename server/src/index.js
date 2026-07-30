import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";

import { attachUser } from "./auth.js";
import authRoutes from "./routes/auth.js";
import studentRoutes from "./routes/students.js";
import taxonomyRoutes from "./routes/taxonomy.js";
import opportunityRoutes from "./routes/opportunities.js";
import applicationRoutes from "./routes/applications.js";
import matchRoutes from "./routes/matches.js";
import notificationRoutes from "./routes/notifications.js";
import adminRoutes from "./routes/admin.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors()); // permissive for local dev (frontend on :5173); same-origin in prod
app.use(express.json({ limit: "1mb" }));
app.use(attachUser); // populate req.user from Bearer token when present

// --- API ---
const api = express.Router();
api.get("/health", (_req, res) => res.json({ status: "ok", time: new Date().toISOString() }));
api.use("/auth", authRoutes);
api.use("/students", studentRoutes);
api.use("/", taxonomyRoutes); // /api/sectors, /api/skills
api.use("/opportunities", opportunityRoutes);
api.use("/applications", applicationRoutes);
api.use("/matches", matchRoutes);
api.use("/notifications", notificationRoutes);
api.use("/admin", adminRoutes);
app.use("/api", api);

// JSON 404 for unknown API routes (so the SPA fallback never swallows them)
app.use("/api", (_req, res) => res.status(404).json({ message: "Not found." }));

// Central error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong on our end. Please try again." });
});

// --- Static SPA (production single-service) ---
const distDir = join(__dirname, "..", "..", "frontend", "dist");
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (_req, res) => res.sendFile(join(distDir, "index.html")));
} else {
  app.get("*", (_req, res) =>
    res
      .status(200)
      .send(
        "<h1>ImpactPath Africa API</h1><p>API is running. The frontend build was not found — run <code>npm run build</code> at the project root.</p>"
      )
  );
}

app.listen(PORT, () => {
  console.log(`[server] ImpactPath API + SPA listening on http://localhost:${PORT}`);
});

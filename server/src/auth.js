import jwt from "jsonwebtoken";
import { dbGet } from "./db.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me-in-production";
const TOKEN_TTL_HOURS = 24; // SPEC FR1.4: session expires after 24h

export function signSession(user) {
  const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 3600 * 1000).toISOString();
  const token = jwt.sign(
    { sub: user.user_id, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: `${TOKEN_TTL_HOURS}h` }
  );
  return {
    token,
    expiresAt,
    user: {
      userId: user.user_id,
      email: user.email,
      role: user.role,
      isVerified: !!user.is_verified,
    },
  };
}

// Populates req.user from a Bearer token when present; never rejects on its own.
export async function attachUser(req, _res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme === "Bearer" && token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const row = await dbGet("SELECT * FROM users WHERE user_id = ?", [payload.sub]);
      if (row) req.user = row;
    } catch {
      /* invalid/expired token -> treated as anonymous */
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "You need to be logged in to do that." });
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "You need to be logged in to do that." });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ message: "You don't have permission to access this." });
    // Self-registered staff accounts wait for an existing admin's approval (SPEC-adjacent to employer approval).
    if (req.user.role === "ADMIN" && !req.user.is_approved)
      return res.status(403).json({ message: "Your staff account is pending approval by an existing administrator." });
    next();
  };
}

export { JWT_SECRET };

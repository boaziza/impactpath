import jwt from "jsonwebtoken";
import { dbGet } from "./db.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me-in-production";
const TOKEN_TTL_HOURS = 24;

export function signSession(user) {
  const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 3600 * 1000).toISOString();
  const token = jwt.sign({ sub: user.user_id, role: user.role, email: user.email }, JWT_SECRET, {
    expiresIn: `${TOKEN_TTL_HOURS}h`,
  });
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

export async function attachUser(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme === "Bearer" && token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const row = await dbGet("SELECT * FROM users WHERE user_id = ?", [payload.sub]);
      if (row) req.user = row;
    } catch {
      // expired/invalid/tampered token — just fall through as anonymous rather than 401 here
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
    if (req.user.role === "ADMIN" && !req.user.is_approved)
      return res.status(403).json({ message: "Your staff account is pending approval by an existing administrator." });
    next();
  };
}

export { JWT_SECRET };

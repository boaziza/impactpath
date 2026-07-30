import { Router } from "express";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { dbGet, dbRun, logAudit } from "../db.js";
import { signSession } from "../auth.js";
import { ah } from "../asyncHandler.js";

const router = Router();
const SALT_ROUNDS = 10;
const AUTO_VERIFY = (process.env.AUTO_VERIFY ?? "true") === "true";
const DEV_RETURN_TOKENS = (process.env.DEV_RETURN_TOKENS ?? "true") === "true";
const ALU_DOMAIN = "@student.com"; // students; ALU staff/admin use @staff.com
const STAFF_DOMAIN = "@staff.com";

function isAluEmail(email) {
  return email.trim().toLowerCase().endsWith(ALU_DOMAIN);
}
function isStaffEmail(email) {
  return email.trim().toLowerCase().endsWith(STAFF_DOMAIN);
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
function passwordProblems(pw) {
  const reasons = [];
  if (!pw || pw.length < 8) reasons.push("at least 8 characters");
  if (!/[A-Z]/.test(pw || "")) reasons.push("one uppercase letter");
  if (!/[0-9]/.test(pw || "")) reasons.push("one number");
  return reasons;
}
function baseUrl(req) {
  return process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`;
}
async function issueToken(userId, purpose, ttlMs) {
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  await dbRun("INSERT INTO email_tokens (token, user_id, purpose, expires_at) VALUES (?,?,?,?)", [
    token,
    userId,
    purpose,
    expiresAt,
  ]);
  return token;
}

// POST /api/auth/register/student
router.post(
  "/register/student",
  ah(async (req, res) => {
    const { email = "", password = "", fullName = "" } = req.body || {};
    const fieldErrors = {};
    if (!fullName.trim()) fieldErrors.fullName = "Full name is required.";
    if (!email.trim()) fieldErrors.email = "Email is required.";
    else if (!isAluEmail(email)) fieldErrors.email = `Students must register with an ${ALU_DOMAIN} email address.`;
    const pwReasons = passwordProblems(password);
    if (pwReasons.length) fieldErrors.password = `Password needs ${pwReasons.join(", ")}.`;
    if (Object.keys(fieldErrors).length)
      return res.status(400).json({ message: "Please fix the highlighted fields.", fieldErrors });

    const existing = await dbGet("SELECT 1 FROM users WHERE email = ?", [email.toLowerCase()]);
    if (existing) return res.status(409).json({ message: "An account with that email already exists." });

    const userId = randomUUID();
    const hash = bcrypt.hashSync(password, SALT_ROUNDS);
    await dbRun("INSERT INTO users (user_id, email, password_hash, role, is_verified) VALUES (?,?,?,?,?)", [
      userId,
      email.toLowerCase(),
      hash,
      "STUDENT",
      AUTO_VERIFY,
    ]);
    await dbRun("INSERT INTO student_profiles (student_id, full_name) VALUES (?,?)", [userId, fullName.trim()]);
    await logAudit(userId, "REGISTER_STUDENT", email.toLowerCase());

    const resp = {
      message: AUTO_VERIFY
        ? "Account created. You can log in now."
        : "Account created. Please check your email to verify your account.",
    };
    const token = await issueToken(userId, "VERIFY", 24 * 3600 * 1000);
    if (DEV_RETURN_TOKENS) resp.verifyUrl = `${baseUrl(req)}/verify?token=${token}`;
    res.status(201).json(resp);
  })
);

// POST /api/auth/register/employer
router.post(
  "/register/employer",
  ah(async (req, res) => {
    const { companyName = "", email = "", password = "", sector = "", description = "" } = req.body || {};
    const fieldErrors = {};
    if (!companyName.trim()) fieldErrors.companyName = "Company name is required.";
    if (!email.trim()) fieldErrors.email = "Email is required.";
    else if (!isValidEmail(email)) fieldErrors.email = "Enter a valid email address.";
    if (!sector.trim()) fieldErrors.sector = "Sector is required.";
    const pwReasons = passwordProblems(password);
    if (pwReasons.length) fieldErrors.password = `Password needs ${pwReasons.join(", ")}.`;
    if (Object.keys(fieldErrors).length)
      return res.status(400).json({ message: "Please fix the highlighted fields.", fieldErrors });

    const existing = await dbGet("SELECT 1 FROM users WHERE email = ?", [email.toLowerCase()]);
    if (existing) return res.status(409).json({ message: "An account with that email already exists." });

    const userId = randomUUID();
    const hash = bcrypt.hashSync(password, SALT_ROUNDS);
    await dbRun("INSERT INTO users (user_id, email, password_hash, role, is_verified) VALUES (?,?,?,?,?)", [
      userId,
      email.toLowerCase(),
      hash,
      "EMPLOYER",
      AUTO_VERIFY,
    ]);
    await dbRun(
      "INSERT INTO employer_profiles (employer_id, company_name, sector, description, is_approved) VALUES (?,?,?,?,false)",
      [userId, companyName.trim(), sector.trim(), description.trim()]
    );
    await logAudit(userId, "REGISTER_EMPLOYER", email.toLowerCase());

    const resp = {
      message: AUTO_VERIFY
        ? "Account created. Your organisation will be reviewed by ALU career services before opportunities go live."
        : "Account created. Please check your email to verify your account.",
    };
    const token = await issueToken(userId, "VERIFY", 24 * 3600 * 1000);
    if (DEV_RETURN_TOKENS) resp.verifyUrl = `${baseUrl(req)}/verify?token=${token}`;
    res.status(201).json(resp);
  })
);

// POST /api/auth/register/staff
router.post(
  "/register/staff",
  ah(async (req, res) => {
    const { email = "", password = "", fullName = "" } = req.body || {};
    const fieldErrors = {};
    if (!fullName.trim()) fieldErrors.fullName = "Full name is required.";
    if (!email.trim()) fieldErrors.email = "Email is required.";
    else if (!isStaffEmail(email)) fieldErrors.email = `Staff must register with a ${STAFF_DOMAIN} email address.`;
    const pwReasons = passwordProblems(password);
    if (pwReasons.length) fieldErrors.password = `Password needs ${pwReasons.join(", ")}.`;
    if (Object.keys(fieldErrors).length)
      return res.status(400).json({ message: "Please fix the highlighted fields.", fieldErrors });

    const existing = await dbGet("SELECT 1 FROM users WHERE email = ?", [email.toLowerCase()]);
    if (existing) return res.status(409).json({ message: "An account with that email already exists." });

    const userId = randomUUID();
    const hash = bcrypt.hashSync(password, SALT_ROUNDS);
    // Staff accounts are role=ADMIN but start unapproved (SPEC-adjacent to employer approval);
    // an existing admin must approve them before any /api/admin/* route will accept them.
    await dbRun(
      "INSERT INTO users (user_id, email, password_hash, role, is_verified, full_name, is_approved) VALUES (?,?,?,?,?,?,false)",
      [userId, email.toLowerCase(), hash, "ADMIN", AUTO_VERIFY, fullName.trim()]
    );
    await logAudit(userId, "REGISTER_STAFF", email.toLowerCase());

    const resp = {
      message: "Account created. An existing administrator must approve your staff account before you can access admin tools.",
    };
    const token = await issueToken(userId, "VERIFY", 24 * 3600 * 1000);
    if (DEV_RETURN_TOKENS) resp.verifyUrl = `${baseUrl(req)}/verify?token=${token}`;
    res.status(201).json(resp);
  })
);

// GET /api/auth/verify?token=
router.get(
  "/verify",
  ah(async (req, res) => {
    const token = String(req.query.token || "");
    const row = await dbGet("SELECT * FROM email_tokens WHERE token = ? AND purpose = 'VERIFY'", [token]);
    if (!row) return res.status(400).json({ message: "This verification link is invalid or has already been used." });
    if (new Date(row.expires_at) < new Date()) {
      await dbRun("DELETE FROM email_tokens WHERE token = ?", [token]);
      return res.status(400).json({ message: "This verification link has expired." });
    }
    await dbRun("UPDATE users SET is_verified = true WHERE user_id = ?", [row.user_id]);
    await dbRun("DELETE FROM email_tokens WHERE token = ?", [token]);
    await logAudit(row.user_id, "VERIFY_EMAIL");
    res.json({ message: "Your email has been verified. You can now log in." });
  })
);

// POST /api/auth/login
router.post(
  "/login",
  ah(async (req, res) => {
    const { email = "", password = "" } = req.body || {};
    const user = await dbGet("SELECT * FROM users WHERE email = ?", [email.trim().toLowerCase()]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    if (!user.is_verified) {
      return res.status(403).json({ message: "Please verify your email address before logging in." });
    }
    await logAudit(user.user_id, "LOGIN");
    res.json(signSession(user));
  })
);

// POST /api/auth/password/forgot
router.post(
  "/password/forgot",
  ah(async (req, res) => {
    const { email = "" } = req.body || {};
    const user = await dbGet("SELECT * FROM users WHERE email = ?", [email.trim().toLowerCase()]);
    const resp = { message: "If an account exists for that email, a password reset link has been sent." };
    if (user) {
      const token = await issueToken(user.user_id, "RESET", 3600 * 1000); // 1h (SPEC FR1.5)
      await logAudit(user.user_id, "PASSWORD_FORGOT");
      if (DEV_RETURN_TOKENS) resp.resetUrl = `${baseUrl(req)}/password/reset?token=${token}`;
    }
    res.json(resp);
  })
);

// POST /api/auth/password/reset
router.post(
  "/password/reset",
  ah(async (req, res) => {
    const { token = "", password = "" } = req.body || {};
    const row = await dbGet("SELECT * FROM email_tokens WHERE token = ? AND purpose = 'RESET'", [token]);
    if (!row) return res.status(400).json({ message: "This reset link is invalid or has already been used." });
    if (new Date(row.expires_at) < new Date()) {
      await dbRun("DELETE FROM email_tokens WHERE token = ?", [token]);
      return res.status(400).json({ message: "This reset link has expired. Please request a new one." });
    }
    const pwReasons = passwordProblems(password);
    if (pwReasons.length)
      return res.status(400).json({
        message: `Password needs ${pwReasons.join(", ")}.`,
        fieldErrors: { password: `Password needs ${pwReasons.join(", ")}.` },
      });

    await dbRun("UPDATE users SET password_hash = ? WHERE user_id = ?", [
      bcrypt.hashSync(password, SALT_ROUNDS),
      row.user_id,
    ]);
    await dbRun("DELETE FROM email_tokens WHERE token = ?", [token]);
    await logAudit(row.user_id, "PASSWORD_RESET");
    res.json({ message: "Your password has been reset. You can now log in." });
  })
);

export default router;

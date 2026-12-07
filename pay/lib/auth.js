// Team sign-in for the admin pages: one shared password (ADMIN_PASSWORD), kept in a signed cookie.
import crypto from "crypto";

const COOKIE = "atstay_pay_admin";
const MAX_AGE_S = 12 * 3600; // stay signed in for 12 hours

const secret = () => process.env.SESSION_SECRET || "";
const sign = (v) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");

export function passwordMatches(input) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected || typeof input !== "string") return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function sessionCookie(name, secure) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  const payload = Buffer.from(JSON.stringify({ n: String(name).slice(0, 40), exp })).toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE_S}${secure ? "; Secure" : ""}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;

export function readSession(req) {
  const raw = (req.headers.cookie || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(COOKIE + "="));
  if (!raw || !secret()) return null;
  const [payload, sig] = raw.slice(COOKIE.length + 1).split(".");
  if (!payload || !sig) return null;
  const good = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return s.exp > Date.now() / 1000 ? s : null;
  } catch { return null; }
}

export function requireAdmin(req, res, next) {
  const s = readSession(req);
  if (!s) return res.redirect(303, "/admin/login");
  req.admin = s;
  next();
}

// Simple in-memory limit on wrong passwords: 10 tries per 15 minutes per IP.
const tries = new Map();
export function loginAllowed(ip) {
  const now = Date.now();
  const t = (tries.get(ip) || []).filter((x) => now - x < 15 * 60e3);
  tries.set(ip, t);
  return t.length < 10;
}
export function recordFailedLogin(ip) { tries.set(ip, [...(tries.get(ip) || []), Date.now()]); }

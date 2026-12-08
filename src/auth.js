// Login.
//   Admin (ADMIN_EMAIL): asks for a one-time code, which is emailed to them (valid 10 minutes).
//   Everyone else: the admin adds their email and generates a login code for them; they sign in with
//   email + that code. Generating a new code signs them out everywhere.
// The session is a signed cookie, so nothing about sessions is stored.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const COOKIE = 'jp_session';
const SESSION_DAYS = 180;
const OTP_MINUTES = 10;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

export const normEmail = (e) => String(e ?? '').trim().toLowerCase();
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const adminEmail = () => normEmail(process.env.ADMIN_EMAIL);
const normCode = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function randomCode(len) {
  let s = '';
  for (const b of crypto.randomBytes(len)) s += ALPHABET[b % ALPHABET.length];
  return s;
}
/** A person's login code: XXXX-XXXX-XXXX. */
export const newLoginCode = () => randomCode(12).match(/.{4}/g).join('-');

export async function hashCode(code) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(normCode(code), salt, 32)).toString('hex')}`;
}
export async function checkCode(code, stored) {
  const [salt, hex] = String(stored || '').split(':');
  if (!salt || !hex || !normCode(code)) return false;
  return crypto.timingSafeEqual(await scrypt(normCode(code), salt, 32), Buffer.from(hex, 'hex'));
}

// ---------- admin one-time codes (memory only) ----------
const otps = new Map(); // email -> { hash, expires, tries }
export async function issueOtp(email) {
  const code = randomCode(6);
  otps.set(email, { hash: await hashCode(code), expires: Date.now() + OTP_MINUTES * 60e3, tries: 0 });
  return code;
}
export async function useOtp(email, code) {
  const o = otps.get(email);
  if (!o || o.expires < Date.now() || o.tries >= 5) { otps.delete(email); return false; }
  o.tries++;
  if (!(await checkCode(code, o.hash))) return false;
  otps.delete(email);
  return true;
}

// ---------- brute-force guard ----------
const fails = new Map();
const WINDOW = 15 * 60e3, MAX_FAILS = 8;
export const blocked = (...keys) => keys.some((k) => { const f = fails.get(k); return f && Date.now() - f.first < WINDOW && f.n >= MAX_FAILS; });
export function noteFail(...keys) {
  for (const k of keys) {
    const f = fails.get(k);
    if (!f || Date.now() - f.first >= WINDOW) fails.set(k, { first: Date.now(), n: 1 }); else f.n++;
  }
}
export const clearFails = (...keys) => keys.forEach((k) => fails.delete(k));

// ---------- signed session cookie ----------
const sign = (secret, body) => crypto.createHmac('sha256', secret).update(body).digest('base64url');

export function setSession(res, req, secret, user) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const body = Buffer.from(JSON.stringify({ e: user.email, v: user.version || 0, exp })).toString('base64url');
  res.cookie(COOKIE, `${body}.${sign(secret, body)}`, { httpOnly: true, sameSite: 'lax', secure: req.secure, expires: new Date(exp), path: '/' });
}
export const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' });

/** { email, version } from a valid cookie, else null. */
export function readSession(req, secret) {
  let raw = null;
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) raw = decodeURIComponent(part.slice(i + 1).trim());
  }
  if (!raw) return null;
  const [body, mac] = raw.split('.');
  if (!body || !mac) return null;
  const want = Buffer.from(sign(secret, body)), got = Buffer.from(mac);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return s.exp > Date.now() ? { email: s.e, version: s.v } : null;
  } catch { return null; }
}

// ---------- email ----------
let transport;
// Two ways to send: Brevo's HTTP API (BREVO_API_KEY; works on hosts that block SMTP, like Render's
// free plan) or plain SMTP (SMTP_HOST).
const brevoOn = () => !!process.env.BREVO_API_KEY;
export const smtpOn = () => brevoOn() || !!process.env.SMTP_HOST;
const fromAddress = () => process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || '';

async function sendBrevo(to, subject, text) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { email: fromAddress(), name: 'Jadhaga Porutham' }, to: [{ email: to }], subject, textContent: text }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
async function mailer() {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    const { default: nodemailer } = await import('nodemailer');
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

/** Send an email. Returns { emailed: true } or { emailed: false, reason }. */
export async function sendMail(to, subject, text) {
  if (!smtpOn()) return { emailed: false, reason: 'Email is not set up on the server.' };
  try {
    if (brevoOn()) await sendBrevo(to, subject, text);
    else await (await mailer()).sendMail({ from: fromAddress(), to, subject, text });
    return { emailed: true };
  } catch (e) {
    console.error('Email send failed:', e.message);
    return { emailed: false, reason: `The email could not be sent (${e.message}).` };
  }
}

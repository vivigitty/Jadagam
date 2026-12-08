import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STARS, RASIS, rasiOf } from './src/stars.js';
import { matchPorutham, PORUTHAMS } from './src/porutham.js';
import { computeChart, zonedToUtc, offsetToUtc } from './src/astro.js';
import { extractJadhagam, listModels, PROVIDERS } from './src/extract.js';
import { runBatch } from './src/batch.js';
import { openStore } from './src/store.js';
import {
  normEmail, validEmail, adminEmail, newLoginCode, hashCode, checkCode, issueOtp, useOtp,
  blocked, noteFail, clearFails, setSession, clearSession, readSession, smtpOn, sendMail,
} from './src/auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

if (!adminEmail()) {
  console.error('Set ADMIN_EMAIL to the admin\'s email address, e.g.  ADMIN_EMAIL=you@example.com npm start');
  process.exit(1);
}
const store = await openStore(process.env.DATA_DIR || path.join(here, 'data'));
const SECRET = process.env.SESSION_SECRET || store.data.secret;

// The admin always has a record (holds their profile and session version).
if (!store.findUser(adminEmail())) {
  await store.update((d) => { d.users.push({ email: adminEmail(), name: 'Admin', role: 'admin', active: true, version: 0, createdAt: new Date().toISOString() }); });
}
const isAdmin = (u) => u.email === adminEmail();

const app = express();
app.set('trust proxy', 1); // behind the host's HTTPS proxy, so secure cookies work
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(here, 'public')));

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch((err) => {
  if (!err.status) console.error(err);
  res.status(err.status || 400).json({ error: err.message || String(err) });
});

// Writes must be JSON: a form on another site cannot send that without the browser blocking it.
app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) && !req.is('application/json')) return res.status(415).json({ error: 'Send JSON.' });
  next();
});

const appUrl = (req) => process.env.APP_URL || `${req.protocol}://${req.get('host')}`;

// ---------- sign in ----------
// Step 1: the email. The admin gets a one-time code by email; everyone else uses the code the admin gave them.
app.post('/api/login/start', wrap(async (req, res) => {
  const email = normEmail(req.body?.email);
  if (!validEmail(email)) throw new Error('Enter a valid email address.');
  if (email !== adminEmail()) {
    const u = store.findUser(email);
    if (!u) throw new HttpError(403, 'This email has not been invited. Access is by invitation only; please ask the admin to add you.');
    if (!u.active) throw new HttpError(403, 'Access for this email has been turned off. Please contact the admin.');
    return res.json({ emailed: false });
  }
  if (blocked(`otp:${email}`)) throw new HttpError(429, 'Too many codes requested. Try again in 15 minutes.');
  noteFail(`otp:${email}`); // counts requests, so codes cannot be requested endlessly
  const code = await issueOtp(email);
  const sent = await sendMail(email, 'Your Jadhaga Porutham sign-in code',
    `Your sign-in code is ${code}\n\nIt works once, for 10 minutes. If you did not ask for it, ignore this email.\n\n${appUrl(req)}`);
  if (!sent.emailed) console.log(`[sign-in] ${sent.reason} Admin code for ${email}: ${code}`);
  res.json({ emailed: sent.emailed, note: sent.emailed ? '' : 'Email is not set up, so the code was written to the server log.' });
}));

// Step 2: email + code.
// "Forgot code?": email the person a fresh login code. The old code is replaced only once the email
// has been sent, so a failed send never locks anyone out. At most one per address every 10 minutes.
const lastForgot = new Map();
app.post('/api/login/forgot', wrap(async (req, res) => {
  const email = normEmail(req.body?.email);
  const u = store.findUser(email);
  if (!u || isAdmin(u)) throw new Error('Use the code you were given, or ask the admin.');
  if (!u.active) throw new HttpError(403, 'Access for this email has been turned off. Please contact the admin.');
  if (Date.now() - (lastForgot.get(email) || 0) < 10 * 60e3) throw new HttpError(429, 'A new code was sent a few minutes ago. Check your inbox and spam folder.');
  lastForgot.set(email, Date.now());
  const code = newLoginCode();
  const sent = await codeMail(u, code, appUrl(req), false);
  if (!sent.emailed) throw new Error('A new code could not be emailed right now. Please ask the admin for one.');
  const hash = await hashCode(code);
  await store.update(() => { u.codeHash = hash; u.version = (u.version || 0) + 1; });
  res.json({ ok: true });
}));

app.post('/api/login', wrap(async (req, res) => {
  const email = normEmail(req.body?.email), code = String(req.body?.code || '');
  const keys = [`ip:${req.ip}`, `em:${email}`];
  if (blocked(...keys)) throw new HttpError(429, 'Too many wrong attempts. Try again in 15 minutes.');
  const u = store.findUser(email);
  const ok = u && u.active && (isAdmin(u) ? await useOtp(email, code) : await checkCode(code, u.codeHash));
  if (!ok) {
    noteFail(...keys);
    throw new HttpError(401, isAdmin(u || { email }) ? 'That code is wrong or has expired. Ask for a new one.' : 'That email and login code do not match.');
  }
  clearFails(...keys);
  await store.update(() => { u.lastLogin = new Date().toISOString(); });
  setSession(res, req, SECRET, u);
  res.json({ ok: true });
}));

app.post('/api/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

// Everything below needs a signed-in person.
app.use('/api', (req, res, next) => {
  const s = readSession(req, SECRET);
  const u = s && store.findUser(s.email);
  if (!u || !u.active || (u.version || 0) !== s.version) return res.status(401).json({ error: 'Please sign in.' });
  req.user = u;
  next();
});
const adminOnly = (req) => { if (!isAdmin(req.user)) throw new HttpError(403, 'Only the admin can do this.'); };

app.get('/api/me', (req, res) => res.json({ email: req.user.email, name: req.user.name, admin: isAdmin(req.user), smtp: smtpOn() }));

// ---------- default profile (one per email) ----------
app.get('/api/profile', (req, res) => res.json(req.user.profile || null));
app.put('/api/profile', wrap(async (req, res) => {
  const p = req.body;
  if (!p || !['bride', 'groom'].includes(p.role)) throw new Error('Profile role must be bride or groom.');
  if (!(p.star >= 1 && p.star <= 27 && p.pada >= 1 && p.pada <= 4)) throw new Error('Profile needs a star and pada.');
  const keep = {
    role: p.role, name: String(p.name || '').slice(0, 80), star: Number(p.star), pada: Number(p.pada), method: String(p.method || 'manual'),
    birth: p.birth && typeof p.birth === 'object' ? { date: String(p.birth.date || ''), time: String(p.birth.time || ''), place: p.birth.place || null } : null,
    chart: p.chart || null, updatedAt: new Date().toISOString(),
  };
  await store.update(() => { req.user.profile = keep; });
  res.json({ ok: true });
}));

// ---------- admin: people and their login codes ----------
const view = (u) => ({ email: u.email, name: u.name || '', admin: isAdmin(u), active: !!u.active, createdAt: u.createdAt, lastLogin: u.lastLogin || null, hasProfile: !!u.profile });
const codeMail = (u, code, url, isNew) => sendMail(u.email, isNew ? 'Your Jadhaga Porutham login' : 'Your new Jadhaga Porutham login code',
  `${u.name ? `Hello ${u.name},` : 'Hello,'}\n\n${isNew ? 'You have been given access to Jadhaga Porutham.' : 'Here is your new login code. The old one no longer works.'}\n\nOpen: ${url}\nEmail: ${u.email}\nLogin code: ${code}\n\nKeep this code private. It works like a password.`);

app.get('/api/admin/users', wrap(async (req, res) => { adminOnly(req); res.json(store.data.users.map(view)); }));

app.post('/api/admin/users', wrap(async (req, res) => {
  adminOnly(req);
  const email = normEmail(req.body?.email), name = String(req.body?.name || '').trim().slice(0, 80);
  if (!validEmail(email)) throw new Error('Enter a valid email address.');
  if (store.findUser(email)) throw new Error('That email is already added. Use "New code" to send a fresh code.');
  const code = newLoginCode();
  const u = { email, name, role: 'user', active: true, version: 0, codeHash: await hashCode(code), createdAt: new Date().toISOString() };
  await store.update((d) => { d.users.push(u); });
  res.json({ user: view(u), code, ...(await codeMail(u, code, appUrl(req), true)) });
}));

const target = (req) => {
  const u = store.findUser(normEmail(req.params.email));
  if (!u) throw new HttpError(404, 'No such person.');
  if (isAdmin(u)) throw new Error('The admin signs in with an emailed code; there is nothing to change here.');
  return u;
};

app.post('/api/admin/users/:email/code', wrap(async (req, res) => {
  adminOnly(req);
  const u = target(req), code = newLoginCode(), hash = await hashCode(code);
  await store.update(() => { u.codeHash = hash; u.version = (u.version || 0) + 1; });
  res.json({ code, ...(await codeMail(u, code, appUrl(req), false)) });
}));

app.patch('/api/admin/users/:email', wrap(async (req, res) => {
  adminOnly(req);
  const u = target(req);
  await store.update(() => { u.active = !!req.body?.active; u.version = (u.version || 0) + 1; });
  res.json(view(u));
}));

app.delete('/api/admin/users/:email', wrap(async (req, res) => {
  adminOnly(req);
  const u = target(req);
  await store.update((d) => { d.users = d.users.filter((x) => x !== u); });
  res.json({ ok: true });
}));

app.get('/api/meta', (req, res) => {
  res.json({
    stars: STARS.slice(1).map(({ n, en, ta }) => ({ n, en, ta, rasis: [1, 2, 3, 4].map((p) => rasiOf(n, p)) })),
    rasis: RASIS.slice(1).map(({ en, ta }, i) => ({ n: i + 1, en, ta })),
    poruthams: PORUTHAMS.map(({ key, en, ta, about }) => ({ key, en, ta, about })),
  });
});

app.get('/api/geocode', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=${encodeURIComponent(q)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Place lookup failed (${r.status})`);
  const j = await r.json();
  res.json((j.results || []).map((x) => ({
    label: [x.name, x.admin2 && x.admin2 !== x.name ? x.admin2 : null, x.admin1, x.country].filter(Boolean).join(', '),
    lat: x.latitude, lon: x.longitude, timezone: x.timezone,
  })));
}));

app.post('/api/chart', wrap(async (req, res) => {
  const { date, time, timezone, utcOffset, lat, lon } = req.body || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Date of birth is required (YYYY-MM-DD).');
  if (!/^\d{1,2}:\d{2}$/.test(time || '')) throw new Error('Time of birth is required (HH:MM).');
  let utc;
  if (utcOffset !== undefined && utcOffset !== null && utcOffset !== '') utc = offsetToUtc(date, time, Number(utcOffset));
  else if (timezone) utc = zonedToUtc(date, time, timezone);
  else throw new Error('Choose a place of birth (or give a UTC offset).');
  res.json(computeChart(utc, Number(lat), Number(lon)));
}));

// ---------- AI settings (provider, model, keys) ----------
// Shared by everyone; only the admin can change them. Keys are kept in the store (or env vars)
// and are never sent back to the browser in full.
async function readSettings() {
  const s = store.data.settings || {};
  return {
    provider: s.provider || 'claude',
    models: { ...Object.fromEntries(Object.entries(PROVIDERS).map(([k, p]) => [k, p.defaultModel])), ...(s.models || {}) },
    keys: s.keys || {},
  };
}
const keyFor = (s, provider) => s.keys[provider] || process.env[PROVIDERS[provider].keyEnv] || '';

app.get('/api/settings', wrap(async (req, res) => {
  const s = await readSettings();
  res.json({
    locked: !isAdmin(req.user),
    provider: s.provider,
    models: s.models,
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, p]) => {
      const saved = s.keys[k], env = process.env[p.keyEnv];
      return [k, { label: p.label, keySource: saved ? 'saved' : env ? 'env' : null, keyHint: (saved || env) ? `…${(saved || env).slice(-4)}` : '', keyEnv: p.keyEnv }];
    })),
  });
}));

app.put('/api/settings', wrap(async (req, res) => {
  adminOnly(req);
  const { provider, models = {}, keys = {} } = req.body || {};
  if (!PROVIDERS[provider]) throw new Error('Unknown provider.');
  const s = await readSettings();
  s.provider = provider;
  for (const k of Object.keys(PROVIDERS)) {
    if (typeof models[k] === 'string') s.models[k] = models[k].trim();
    if (keys[k] === null) delete s.keys[k]; // remove
    else if (typeof keys[k] === 'string' && keys[k].trim()) s.keys[k] = keys[k].trim(); // empty string = unchanged
  }
  await store.update((d) => { d.settings = s; });
  res.json({ ok: true });
}));

app.post('/api/models', wrap(async (req, res) => {
  adminOnly(req);
  const { provider, key } = req.body || {};
  if (!PROVIDERS[provider]) throw new Error('Unknown provider.');
  const s = await readSettings();
  res.json(await listModels(provider, (key || '').trim() || keyFor(s, provider)));
}));

app.post('/api/extract', wrap(async (req, res) => {
  adminOnly(req); // AI is billed to the admin's key
  const { data, mediaType } = req.body || {};
  if (!data) throw new Error('No file received.');
  const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
  if (!ok.includes(mediaType)) throw new Error('Upload a JPG, PNG, WEBP or PDF.');
  const s = await readSettings();
  res.json(await extractJadhagam({ provider: s.provider, model: s.models[s.provider], key: keyFor(s, s.provider) }, data, mediaType));
}));

app.post('/api/match', wrap(async (req, res) => {
  const { bride, groom } = req.body || {};
  res.json(matchPorutham(bride, groom));
}));

app.post('/api/batch', wrap(async (req, res) => {
  const { data, profile, role } = req.body || {};
  if (!data) throw new Error('No file received.');
  res.json(await runBatch(Buffer.from(data, 'base64'), { star: Number(profile?.star), pada: Number(profile?.pada) }, role));
}));

app.listen(PORT, () => console.log(`Jadhaga Porutham running at http://localhost:${PORT} · data: ${store.where} · email ${smtpOn() ? 'on' : 'off (codes go to this log)'}`));

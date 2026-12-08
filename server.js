import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STARS, RASIS, rasiOf } from './src/stars.js';
import { matchPorutham, PORUTHAMS } from './src/porutham.js';
import { computeChart, zonedToUtc, offsetToUtc } from './src/astro.js';
import { extractJadhagam, listModels, PROVIDERS } from './src/extract.js';
import { runBatch } from './src/batch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_FILE = path.join(here, 'data', 'profile.json');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(here, 'public')));

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
  console.error(err);
  res.status(err.status || 400).json({ error: err.message || String(err) });
});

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
// Keys live in data/settings.json on this machine (or in env vars) and are never sent back to the browser in full.
const SETTINGS_FILE = path.join(here, 'data', 'settings.json');
async function readSettings() {
  let s = {};
  try { s = JSON.parse(await fs.readFile(SETTINGS_FILE, 'utf8')); } catch { /* first run */ }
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
    provider: s.provider,
    models: s.models,
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, p]) => {
      const saved = s.keys[k], env = process.env[p.keyEnv];
      return [k, { label: p.label, keySource: saved ? 'saved' : env ? 'env' : null, keyHint: (saved || env) ? `…${(saved || env).slice(-4)}` : '', keyEnv: p.keyEnv }];
    })),
  });
}));

app.put('/api/settings', wrap(async (req, res) => {
  const { provider, models = {}, keys = {} } = req.body || {};
  if (!PROVIDERS[provider]) throw new Error('Unknown provider.');
  const s = await readSettings();
  s.provider = provider;
  for (const k of Object.keys(PROVIDERS)) {
    if (typeof models[k] === 'string') s.models[k] = models[k].trim();
    if (keys[k] === null) delete s.keys[k]; // remove
    else if (typeof keys[k] === 'string' && keys[k].trim()) s.keys[k] = keys[k].trim(); // empty string = unchanged
  }
  await fs.mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(s, null, 2));
  res.json({ ok: true });
}));

app.post('/api/models', wrap(async (req, res) => {
  const { provider, key } = req.body || {};
  if (!PROVIDERS[provider]) throw new Error('Unknown provider.');
  const s = await readSettings();
  res.json(await listModels(provider, (key || '').trim() || keyFor(s, provider)));
}));

app.post('/api/extract', wrap(async (req, res) => {
  const { data, mediaType } = req.body || {};
  if (!data) throw new Error('No file received.');
  const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
  if (!ok.includes(mediaType)) throw new Error('Upload a JPG, PNG, WEBP or PDF.');
  const s = await readSettings();
  res.json(await extractJadhagam({ provider: s.provider, model: s.models[s.provider], key: keyFor(s, s.provider) }, data, mediaType));
}));

app.get('/api/profile', wrap(async (req, res) => {
  try { res.json(JSON.parse(await fs.readFile(PROFILE_FILE, 'utf8'))); }
  catch { res.json(null); }
}));

app.put('/api/profile', wrap(async (req, res) => {
  const p = req.body;
  if (!p || !['bride', 'groom'].includes(p.role)) throw new Error('Profile role must be bride or groom.');
  if (!(p.star >= 1 && p.star <= 27 && p.pada >= 1 && p.pada <= 4)) throw new Error('Profile needs a star and pada.');
  await fs.mkdir(path.dirname(PROFILE_FILE), { recursive: true });
  await fs.writeFile(PROFILE_FILE, JSON.stringify({ ...p, updatedAt: new Date().toISOString() }, null, 2));
  res.json({ ok: true });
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

app.listen(PORT, () => console.log(`Jadhaga Porutham running at http://localhost:${PORT}`));

// All app data in one small YAML file: users (with their default profile) and AI settings.
//
// Where it lives:
//   - default: data/store.yaml on this machine (DATA_DIR changes the folder)
//   - STORE_GITHUB_REPO=owner/repo + STORE_GITHUB_TOKEN: a file in a (private) GitHub repo, read at
//     start-up and written back on every change. Free hosts wipe their disk on restart; this survives.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';

const EMPTY = () => ({ secret: crypto.randomBytes(32).toString('hex'), settings: {}, users: [] });

function fileBackend(file) {
  return {
    where: file,
    async read() {
      try { return await fs.readFile(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    },
    async write(text) {
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, text, { mode: 0o600 });
      await fs.rename(tmp, file);
    },
  };
}

function githubBackend(repo, token, filePath, branch) {
  const url = `https://api.github.com/repos/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'jadhaga-porutham' };
  let sha = null;
  return {
    where: `github:${repo}/${filePath}${branch ? `@${branch}` : ''}`,
    async read() {
      const r = await fetch(`${url}${branch ? `?ref=${encodeURIComponent(branch)}` : ''}`, { headers });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`Could not read the store from GitHub (${r.status}). Check STORE_GITHUB_REPO and STORE_GITHUB_TOKEN.`);
      const j = await r.json();
      sha = j.sha;
      return Buffer.from(j.content, 'base64').toString('utf8');
    },
    async write(text) {
      const body = { message: 'Update Jadhaga Porutham store', content: Buffer.from(text).toString('base64'), ...(sha ? { sha } : {}), ...(branch ? { branch } : {}) };
      const r = await fetch(url, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(`Could not save the store to GitHub (${r.status}).`);
      sha = (await r.json()).content.sha;
    },
  };
}

export async function openStore(dataDir) {
  const repo = process.env.STORE_GITHUB_REPO, token = process.env.STORE_GITHUB_TOKEN;
  const backend = repo && token
    ? githubBackend(repo, token, process.env.STORE_GITHUB_PATH || 'jadhaga-store.yaml', process.env.STORE_GITHUB_BRANCH || '')
    : fileBackend(path.join(dataDir, 'store.yaml'));

  const text = await backend.read();
  const data = { ...EMPTY(), ...(text ? YAML.parse(text) || {} : {}) };
  if (!Array.isArray(data.users)) data.users = [];
  let chain = Promise.resolve();

  const store = {
    where: backend.where,
    data,
    /** Apply a change and save. Saves run one at a time, in order. */
    update(fn) {
      const run = chain.then(async () => {
        const out = await fn(data);
        await backend.write(`# Jadhaga Porutham data. Login codes are stored only as hashes.\n${YAML.stringify(data)}`);
        return out;
      });
      chain = run.catch(() => {});
      return run;
    },
    findUser: (email) => data.users.find((u) => u.email === email) || null,
  };
  if (!text) await store.update(() => {}); // create the file, with its session secret
  return store;
}

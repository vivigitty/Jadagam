const $ = (sel, root = document) => root.querySelector(sel);
const api = async (url, opts = {}) => {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith('/api/login') && ME) { location.reload(); throw new Error('Signed out.'); }
  if (!r.ok) throw Object.assign(new Error(j.error || `Request failed (${r.status})`), { status: r.status });
  return j;
};
let ME = null; // the signed-in person
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtScore = (x) => (x === 0.5 ? '½' : Number.isInteger(x) ? String(x) : `${Math.floor(x)}½`);

let META;

/**
 * Read a file as base64. Photos are shrunk to at most 1600px on the long edge (JPEG),
 * which keeps the chart legible while cutting image tokens and upload size.
 */
async function prepareFile(file) {
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return { data: await toB64(file), mediaType: file.type };
  const img = await createImageBitmap(file);
  const MAX = 1600, scale = Math.min(1, MAX / Math.max(img.width, img.height));
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) return { data: await toB64(file), mediaType: file.type };
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
  return { data: await toB64(blob), mediaType: 'image/jpeg' };
}

// ---------- AI settings dialog ----------
const KEY_HELP = {
  claude: 'Get a key at platform.claude.com (paid, billed per use). Leave blank to use ANTHROPIC_API_KEY or an `ant auth login` sign-in on the server.',
  gemini: 'Get a key at aistudio.google.com. The free tier is rate-limited, and Google may use free-tier data to improve its products.',
  openai: 'Get a key at platform.openai.com (paid, prepaid credits). Pick a vision-capable model.',
};

function initSettings() {
  const dlg = $('#settingsDlg');
  let S; // settings from server
  let draftKeys = {}, draftModels = {};
  const cur = () => dlg.querySelector('input[name=provider]:checked')?.value || 'claude';
  const st = (msg, kind = '') => { const e = $('#settingsStatus'); e.textContent = msg; e.className = `status ${kind}`; };

  const showProvider = (p) => {
    const info = S.providers[p];
    $('#keyInput').value = draftKeys[p] || '';
    $('#keyInput').placeholder = info.keySource ? `Saved ${info.keyHint} (type to replace)` : p === 'claude' ? 'sk-ant-… (optional, see below)' : 'Paste your API key';
    $('#keyState').textContent = info.keySource === 'saved' ? `saved ${info.keyHint}` : info.keySource === 'env' ? `from ${info.keyEnv} ${info.keyHint}` : '';
    $('#removeKey').hidden = info.keySource !== 'saved';
    $('#keyHelp').textContent = KEY_HELP[p];
    $('#modelInput').value = draftModels[p] ?? S.models[p] ?? '';
    $('#modelList').innerHTML = '';
    st('');
  };
  let shown = 'claude';
  dlg.querySelectorAll('input[name=provider]').forEach((r) => r.addEventListener('change', () => {
    draftKeys[shown] = $('#keyInput').value; draftModels[shown] = $('#modelInput').value;
    shown = cur(); showProvider(shown);
  }));

  const updateLabels = () => {
    const p = S.provider;
    document.querySelectorAll('.ai-name').forEach((e) => { e.textContent = `${S.providers[p].label.split(' ')[0]} · ${S.models[p] || 'no model chosen'}`; });
  };

  async function load() {
    S = await api('/api/settings');
    $('#openSettings').hidden = !!S.locked;
    document.querySelectorAll('.open-settings').forEach((a) => { a.hidden = !!S.locked; });
    updateLabels();
  }

  async function open() {
    await load();
    draftKeys = {}; draftModels = {};
    shown = S.provider;
    dlg.querySelector(`input[name=provider][value=${shown}]`).checked = true;
    showProvider(shown);
    dlg.showModal();
  }
  $('#openSettings').addEventListener('click', open);
  document.addEventListener('click', (e) => { if (e.target.closest('.open-settings')) { e.preventDefault(); open(); } });

  $('#loadModels').addEventListener('click', async () => {
    const p = cur();
    st('Loading models…');
    try {
      const list = await api('/api/models', { method: 'POST', body: JSON.stringify({ provider: p, key: $('#keyInput').value }) });
      $('#modelList').innerHTML = list.map((m) => `<option value="${esc(m.id)}">${esc(m.name || m.id)}</option>`).join('');
      st(`${list.length} models available. Click the model box to choose one.`, 'good');
      if (!$('#modelInput').value && list[0]) $('#modelInput').value = list[0].id;
    } catch (e) { st(e.message, 'bad'); }
  });

  $('#removeKey').addEventListener('click', async () => {
    const p = cur();
    await api('/api/settings', { method: 'PUT', body: JSON.stringify({ provider: S.provider, keys: { [p]: null } }) });
    await load(); showProvider(p); st('Saved key removed.', 'good');
  });

  $('#saveSettings').addEventListener('click', async () => {
    const p = cur();
    draftKeys[p] = $('#keyInput').value; draftModels[p] = $('#modelInput').value;
    if (!draftModels[p]?.trim()) return st('Choose a model (use Load models).', 'bad');
    const needsKey = p !== 'claude' && !S.providers[p].keySource && !draftKeys[p]?.trim();
    if (needsKey) return st('Paste an API key for this provider.', 'bad');
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify({ provider: p, models: draftModels, keys: draftKeys }) });
      await load();
      dlg.close();
    } catch (e) { st(e.message, 'bad'); }
  });

  return load();
}

/** One person's input panel: birth details / upload / manual, all resolving to star + pada. */
function createPerson(root) {
  root.append($('#personTpl').content.cloneNode(true));
  const f = (name) => root.querySelector(`[data-f="${name}"]`);
  const state = { method: 'birth', place: null, chart: null, extracted: null, file: null };

  // star / pada selects
  const starSel = f('star'), padaSel = f('pada');
  starSel.innerHTML = '<option value="">Select…</option>' + META.stars.map((s) => `<option value="${s.n}">${s.en} · ${s.ta}</option>`).join('');
  padaSel.innerHTML = '<option value="">—</option>' + [1, 2, 3, 4].map((p) => `<option value="${p}">${p}</option>`).join('');
  const updateRasi = () => {
    const s = META.stars[starSel.value - 1], p = Number(padaSel.value);
    const out = f('rasi');
    if (!s) { out.textContent = '—'; return; }
    if (!p) {
      const set = [...new Set(s.rasis)].map((r) => META.rasis[r - 1].en);
      out.textContent = set.length > 1 ? `${set.join(' / ')} (pick pada)` : set[0];
      return;
    }
    const r = META.rasis[s.rasis[p - 1] - 1];
    out.innerHTML = `${r.en} <span class="ta">${r.ta}</span>`;
  };
  starSel.addEventListener('change', () => { state.chart = null; renderExtra(); updateRasi(); });
  padaSel.addEventListener('change', updateRasi);

  // tabs. Reading a jadhagam needs AI, so only the admin sees that tab.
  if (!ME?.admin) root.querySelector('[data-tab="upload"]').remove();
  const setTab = (tab) => {
    if (!root.querySelector(`[data-tab="${tab}"]`)) tab = 'manual';
    state.method = tab;
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    root.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
  };
  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  setTab('birth');

  const status = (msg, kind = '') => { const s = f('status'); s.textContent = msg; s.className = `status ${kind}`; };

  // place autocomplete
  const placeIn = f('place'), sugg = root.querySelector('.suggest');
  let t;
  placeIn.addEventListener('input', () => {
    state.place = null; f('placeInfo').textContent = '';
    clearTimeout(t);
    const q = placeIn.value.trim();
    if (q.length < 2) { sugg.hidden = true; return; }
    t = setTimeout(async () => {
      try {
        const list = await api(`/api/geocode?q=${encodeURIComponent(q)}`);
        sugg.innerHTML = list.map((x, i) => `<li data-i="${i}">${esc(x.label)}</li>`).join('') || '<li class="none">No match</li>';
        sugg.hidden = false;
        sugg.onclick = (e) => {
          const li = e.target.closest('li[data-i]'); if (!li) return;
          setPlace(list[li.dataset.i]); sugg.hidden = true;
        };
      } catch (e) { status(e.message, 'bad'); }
    }, 250);
  });
  placeIn.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; }, 200));
  const setPlace = (p) => {
    state.place = p;
    placeIn.value = p.label;
    f('placeInfo').textContent = `${p.lat.toFixed(2)}°, ${p.lon.toFixed(2)}° · ${p.timezone}`;
  };

  async function calc() {
    const date = f('date').value, time = f('time').value;
    if (!date || !time) return status('Enter the date and time of birth.', 'bad');
    if (!state.place) return status('Pick the place of birth from the suggestions.', 'bad');
    status('Calculating…');
    try {
      const c = await api('/api/chart', { method: 'POST', body: JSON.stringify({ date, time, timezone: state.place.timezone, lat: state.place.lat, lon: state.place.lon }) });
      state.chart = c;
      starSel.value = c.star; padaSel.value = c.pada; updateRasi(); renderExtra();
      status(`${c.starName} pada ${c.pada}, ${c.rasiName} rasi.${c.nearBoundary ? ' The Moon is near a pada boundary, so check the birth time.' : ''}`, c.nearBoundary ? 'warn' : 'good');
    } catch (e) { status(e.message, 'bad'); }
  }
  root.querySelector('[data-act="calc"]').addEventListener('click', calc);

  // upload
  const fileIn = f('file'), readBtn = root.querySelector('[data-act="read"]'), preview = root.querySelector('.preview');
  fileIn.addEventListener('change', () => {
    const file = fileIn.files[0]; state.file = file || null; readBtn.disabled = !file;
    root.querySelector('.drop-text').innerHTML = file ? `<strong>${esc(file.name)}</strong><br /><small>${(file.size / 1024).toFixed(0)} KB · choose another</small>` : '';
    if (file && file.type.startsWith('image/')) { preview.src = URL.createObjectURL(file); preview.hidden = false; } else preview.hidden = true;
  });
  readBtn.addEventListener('click', async () => {
    const file = state.file; if (!file) return;
    if (file.size > 18 * 1024 * 1024) return status('File is too large (max 18 MB).', 'bad');
    status('Reading the jadhagam… this can take a few seconds.');
    readBtn.disabled = true;
    try {
      const { data, mediaType } = await prepareFile(file);
      const x = await api('/api/extract', { method: 'POST', body: JSON.stringify({ data, mediaType }) });
      const u = x.meta?.usage;
      const usageText = u ? ` · ${x.meta.model}: ${u.input.toLocaleString()} input + ${u.output.toLocaleString()} output tokens, ${(x.meta.ms / 1000).toFixed(1)}s` : '';
      state.extracted = x;
      if (x.name && !f('name').value) f('name').value = x.name;
      if (x.birth_date) f('date').value = x.birth_date;
      if (x.birth_time) f('time').value = x.birth_time;
      if (x.birth_place) placeIn.value = x.birth_place;
      const found = [];
      if (x.star) {
        starSel.value = x.star;
        let pada = x.pada;
        if (!pada && x.rasi) { // pick a pada consistent with the rasi for split stars
          const s = META.stars[x.star - 1]; const idx = s.rasis.indexOf(x.rasi);
          if (new Set(s.rasis).size === 1 && idx >= 0) pada = null; else if (idx >= 0) pada = idx + 1;
        }
        padaSel.value = pada || '';
        found.push(`${META.stars[x.star - 1].en}${x.pada ? ` pada ${x.pada}` : ''}`);
      }
      if (x.rasi) found.push(`${META.rasis[x.rasi - 1].en} rasi`);
      updateRasi(); state.chart = null; renderExtra();
      if (x.star && !x.pada) {
        status(`Read: ${found.join(', ')}. The pada was not written. Pick it below${x.birth_date && x.birth_time ? ', or use Birth details → Calculate' : ''}.`, 'warn');
      } else if (x.star) {
        status(`Read: ${found.join(', ')} (confidence: ${x.confidence}). Check below.${x.notes ? ` Note: ${x.notes}` : ''}`, x.confidence === 'high' ? 'good' : 'warn');
      } else if (x.birth_date && x.birth_time) {
        status('No star found, but birth details were read. Pick the place and calculate.', 'warn');
        setTab('birth');
      } else status(`Could not read the star from this file.${x.notes ? ` ${x.notes}` : ''} Pick it below.`, 'bad');
      if (usageText) f('status').insertAdjacentHTML('beforeend', `<br /><span class="usage">${esc(usageText.slice(3))}</span>`);
    } catch (e) { status(e.message, 'bad'); }
    finally { readBtn.disabled = false; }
  });

  function renderExtra() {
    const c = state.chart, el = f('extra');
    if (!c) { el.innerHTML = ''; return; }
    el.innerHTML = `
      <span><b>Lagnam</b> ${esc(c.lagnaName || '—')}</span>
      <span><b>Chevvai dosham</b> ${c.chevvai ? (c.chevvai.present ? 'Yes' : c.chevvai.cancelled ? 'Cancelled' : 'No') : '—'}</span>
      <span class="muted">Moon ${c.moonLongitude.toFixed(2)}° (Lahiri)</span>`;
  }

  return {
    get() {
      const star = Number(starSel.value), pada = Number(padaSel.value);
      return {
        name: f('name').value.trim(), star, pada, method: state.method,
        birth: { date: f('date').value, time: f('time').value, place: state.place },
        chart: state.chart,
      };
    },
    set(p) {
      if (!p) return;
      f('name').value = p.name || '';
      if (p.birth) { f('date').value = p.birth.date || ''; f('time').value = p.birth.time || ''; if (p.birth.place) setPlace(p.birth.place); }
      starSel.value = p.star || ''; padaSel.value = p.pada || '';
      state.chart = p.chart || null;
      setTab(p.method || 'manual');
      updateRasi(); renderExtra();
    },
    validate(label) {
      const v = this.get();
      if (!v.star) throw new Error(`${label}: choose or calculate the nakshatram.`);
      if (!v.pada) throw new Error(`${label}: choose the padam.`);
      return v;
    },
  };
}

// ---------- page ----------
let role = 'bride';
const other = (r) => (r === 'bride' ? 'groom' : 'bride');
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function setRole(r) {
  role = r;
  document.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.role === r)));
  $('#profileTitle').textContent = `${cap(r)} · ${r === 'bride' ? 'பெண்' : 'ஆண்'}`;
  $('#matchTitle').textContent = `${cap(other(r))} · ${other(r) === 'bride' ? 'பெண்' : 'ஆண்'}`;
}

/** Full porutham breakdown as HTML (used for the single match and for each Excel row). */
function resultsHtml(m, bride, groom) {
  const pct = (m.total / m.max) * 100;
  const pips = (s) => `<span class="pips" aria-label="${fmtScore(s)} of 1"><i class="${s >= 1 ? 'full' : s > 0 ? 'half' : ''}"></i></span>`;
  const who = (p, x, label) => `
    <div class="who">
      <p class="label">${label}</p>
      <p class="who-name">${esc(p.name || cap(label.toLowerCase()))}</p>
      <p>${esc(x.starName)} <span class="ta">${esc(x.starTa)}</span> · pada ${x.pada}</p>
      <p>${esc(x.rasiName)} <span class="ta">${esc(x.rasiTa)}</span></p>
    </div>`;
  const chev = (p, label) => p.chart?.chevvai ? `<li><b>${label}:</b> ${esc(p.chart.chevvai.text)}</li>` : '';
  const chevText = chev(bride, 'Bride') + chev(groom, 'Groom');

  return `
    <div class="summary verdict-${m.verdict.level}">
      ${who(bride, m.bride, 'Bride')}
      <div class="ring" style="--p:${pct}">
        <div><strong>${fmtScore(m.total)}</strong><span>/ ${m.max}</span></div>
      </div>
      ${who(groom, m.groom, 'Groom')}
      <p class="verdict">${esc(m.verdict.text)}</p>
      <p class="counts">Star count ${m.count} · Rasi count ${m.rasiCount}</p>
    </div>

    <ol class="porutham-list">
      ${m.results.map((r, i) => `
        <li class="row s${String(r.score).replace('.', '')}">
          <span class="num">${i + 1}</span>
          <div class="pname">
            <p><strong>${esc(r.en)}</strong> ${r.essential ? '<em class="tag">essential</em>' : ''}${r.critical ? '<em class="tag crit">critical</em>' : ''}</p>
            <p class="ta">${esc(r.ta)}</p>
            <p class="about">${esc(r.about)}</p>
          </div>
          <div class="why">
            <p>${esc(r.reason)}</p>
            ${r.notes.map((n) => `<p class="note">${esc(n)}</p>`).join('')}
          </div>
          <div class="score">${pips(r.score)}<strong>${fmtScore(r.score)}</strong><span>${esc(r.grade)}</span></div>
        </li>`).join('')}
    </ol>

    <div class="extras">
      <div class="extra-card">
        <h3>Nadi porutham <span class="ta">நாடி</span></h3>
        <p class="${m.nadi.ok ? 'good' : 'bad'}">${esc(m.nadi.text)}</p>
        <p class="muted">Not counted in the ten.</p>
      </div>
      <div class="extra-card">
        <h3>Chevvai dosham <span class="ta">செவ்வாய்</span></h3>
        ${chevText ? `<ul>${chevText}</ul>` : '<p class="muted">Calculated only when birth date, time and place are given.</p>'}
        <p class="muted">It matters when one chart has it and the other does not.</p>
      </div>
      ${m.advisories.length ? `<div class="extra-card"><h3>Also note</h3><ul>${m.advisories.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
    </div>`;
}

function renderResults(m, bride, groom) {
  const el = $('#results');
  el.innerHTML = resultsHtml(m, bride, groom);
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Excel list ----------
const STATUS_CLASS = { Completed: 'completed', 'Completed with Assumption': 'assumed', Error: 'error' };

function initBatch(profile) {
  const fileIn = $('#batchFile'), runBtn = $('#batchRun'), dlBtn = $('#batchDownload');
  const st = (msg, kind = '') => { const e = $('#batchStatus'); e.textContent = msg; e.className = `status ${kind}`; };
  let result = null, fileName = '', dlUrl = null;

  fileIn.addEventListener('change', () => {
    const f = fileIn.files[0];
    runBtn.disabled = !f;
    fileName = f ? f.name : '';
    $('#batchFileText').innerHTML = f ? `<strong>${esc(f.name)}</strong><br /><small>${(f.size / 1024).toFixed(0)} KB · choose another</small>` : '<strong>Choose an Excel file</strong><br /><small>.xlsx</small>';
  });

  const tabLabel = (r) => esc(r.name || r.id || `Row ${r.row}`);
  const dot = (r) => `<i class="dot ${r.match ? r.match.verdict.level : 'err'}"></i>`;

  function showTab(i) {
    $('#batchTabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.i === String(i))));
    const panel = $('#batchPanel');
    if (i === 'all') {
      panel.innerHTML = `
        <div class="batch-table-wrap"><table class="batch-table">
          <thead><tr><th>#</th><th>ID</th><th>Name</th><th>Star - Padham</th><th>Status</th><th>Star used</th><th>Score</th><th>Verdict</th><th>Remarks</th></tr></thead>
          <tbody>${result.rows.map((r, k) => `
            <tr ${r.match ? `data-go="${k}"` : ''}>
              <td>${esc(r.sno || r.row)}</td><td>${esc(r.id)}</td><td>${esc(r.name)}</td><td>${esc(r.input) || '<span class="muted">blank</span>'}</td>
              <td><span class="badge ${STATUS_CLASS[r.status]}">${esc(r.status)}</span></td>
              <td>${r.match ? `${esc(r.match[other(role)].starName)} ${r.pada}` : '—'}</td>
              <td class="num">${r.match ? `${fmtScore(r.match.total)}/10` : '—'}</td>
              <td>${r.match ? `<span class="${{ ok: 'good', warn: 'warn', reject: 'bad' }[r.match.verdict.level]}">${esc(r.match.verdict.text)}</span>` : ''}</td>
              <td class="muted">${esc(r.remark)}</td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      panel.querySelectorAll('tr[data-go]').forEach((tr) => tr.addEventListener('click', () => {
        showTab(Number(tr.dataset.go));
        $('#batchTabs').querySelector(`[data-i="${tr.dataset.go}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
      }));
      return;
    }
    const r = result.rows[i];
    const p = result.profile;
    const them = { name: r.name || r.id };
    const [bride, groom] = role === 'bride' ? [p, them] : [them, p];
    panel.innerHTML = `
      <p class="hint">${esc(r.id)}${r.id ? ' · ' : ''}Sheet input: <b>${esc(r.input)}</b> · <span class="badge ${STATUS_CLASS[r.status]}">${esc(r.status)}</span></p>
      ${r.status === 'Completed with Assumption' ? `<p class="assume-note"><b>Assumption:</b> ${esc(r.remark)}</p>` : ''}
      <div class="batch-panel-results">${resultsHtml(r.match, bride, groom)}</div>`;
  }

  runBtn.addEventListener('click', async () => {
    const f = fileIn.files[0]; if (!f) return;
    let p;
    try { p = profile.validate(`Default profile (${role})`); } catch (e) { return st(`${e.message} The list is matched against it.`, 'bad'); }
    if (f.size > 15 * 1024 * 1024) return st('File is too large (max 15 MB).', 'bad');
    st('Matching the list…'); runBtn.disabled = true;
    try {
      const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
      result = await api('/api/batch', { method: 'POST', body: JSON.stringify({ data, role, profile: { star: p.star, pada: p.pada } }) });
      result.profile = p;
      const s = result.summary;
      $('#batchCounts').innerHTML = `
        <span class="pill"><b>${s.total}</b>rows</span>
        <span class="pill st-completed"><b>${s.completed}</b>Completed</span>
        <span class="pill st-assumed"><b>${s.assumed}</b>Completed with Assumption</span>
        <span class="pill st-error"><b>${s.errors}</b>Error</span>`;
      const matched = result.rows.map((r, i) => [r, i]).filter(([r]) => r.match);
      $('#batchTabs').innerHTML = `<button type="button" role="tab" data-i="all">All rows</button>` +
        matched.map(([r, i]) => `<button type="button" role="tab" data-i="${i}" title="${esc(r.id)}">${dot(r)}${tabLabel(r)}${r.status === 'Completed with Assumption' ? ' *' : ''}</button>`).join('');
      $('#batchTabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.i === 'all' ? 'all' : Number(b.dataset.i))));
      showTab('all');
      $('#batchOut').hidden = false;

      if (dlUrl) URL.revokeObjectURL(dlUrl);
      const bytes = Uint8Array.from(atob(result.file), (c) => c.charCodeAt(0));
      dlUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      dlBtn.hidden = false;
      st(`Read column "${result.column}" on sheet "${result.sheet}". Tabs marked * used an assumed padham.`, s.errors ? 'warn' : 'good');
    } catch (e) { st(e.message, 'bad'); }
    finally { runBtn.disabled = false; }
  });

  dlBtn.addEventListener('click', () => {
    if (!dlUrl) return;
    const a = document.createElement('a');
    a.href = dlUrl; a.download = fileName.replace(/\.xlsx$/i, '') + ' - porutham results.xlsx';
    document.body.append(a); a.click(); a.remove();
  });
}

// ---------- sign in ----------
function showLogin() {
  $('#login').hidden = false;
  const st = (m, k = '') => { const e = $('#loginStatus'); e.textContent = m; e.className = `status ${k}`; };
  let email = '';
  $('#loginEmailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    email = $('#loginEmail').value.trim();
    st('…');
    try {
      const r = await api('/api/login/start', { method: 'POST', body: JSON.stringify({ email }) });
      $('#loginCodeHint').textContent = r.emailed ? `We emailed a sign-in code to ${email}. It works for 10 minutes.`
        : r.note || `Enter the login code the admin gave you for ${email}. No new code is sent; check the invitation email.`;
      $('#loginForgot').hidden = !!r.emailed || !!r.note; // the admin gets a fresh code each time anyway
      $('#loginEmailForm').hidden = true; $('#loginCodeForm').hidden = false; $('#loginCode').value = ''; $('#loginCode').focus();
      st('');
    } catch (err) { st(err.message, 'bad'); }
  });
  $('#loginCodeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    st('Signing in…');
    try {
      await api('/api/login', { method: 'POST', body: JSON.stringify({ email, code: $('#loginCode').value }) });
      location.reload();
    } catch (err) { st(err.message, 'bad'); }
  });
  $('#loginForgot').addEventListener('click', async () => {
    if (!confirm(`Email a new login code to ${email}? Your old code will stop working.`)) return;
    st('Sending a new code…');
    try {
      await api('/api/login/forgot', { method: 'POST', body: JSON.stringify({ email }) });
      st(`A new code was emailed to ${email}. Check your spam folder too.`, 'good');
    } catch (err) { st(err.message, 'bad'); }
  });
  $('#loginBack').addEventListener('click', () => { $('#loginEmailForm').hidden = false; $('#loginCodeForm').hidden = true; st(''); });
  $('#loginEmail').focus();
}

// ---------- admin: people ----------
function initPeople() {
  const dlg = $('#peopleDlg');
  const st = (m, k = '') => { const e = $('#peopleStatus'); e.textContent = m; e.className = `status ${k}`; };
  const when = (t) => (t ? new Date(t).toLocaleString() : '—');
  const showCode = (email, r) => {
    const box = $('#codeBox');
    box.innerHTML = `Login code for <b>${esc(email)}</b>:<br /><code>${esc(r.code)}</code><button type="button" class="btn small" data-copy>Copy</button>
      <p class="${r.emailed ? 'good' : 'warn'}" style="margin:8px 0 0">${r.emailed ? 'Emailed to them.' : `${esc(r.reason || 'Not emailed.')} Send it to them yourself.`} It is shown only once.</p>`;
    box.querySelector('[data-copy]').onclick = () => navigator.clipboard.writeText(r.code).then(() => st('Code copied.', 'good'));
    box.hidden = false;
  };
  async function load() {
    const list = await api('/api/admin/users');
    $('#peopleRows').innerHTML = list.map((u) => `
      <tr data-email="${esc(u.email)}">
        <td>${esc(u.email)}</td><td>${esc(u.name)}</td>
        <td>${u.admin ? '<span class="badge completed">Admin</span>' : u.active ? '<span class="badge completed">Active</span>' : '<span class="badge error">Off</span>'}</td>
        <td class="muted">${esc(when(u.lastLogin))}</td><td>${u.hasProfile ? '✓' : '—'}</td>
        <td>${u.admin ? '<span class="muted">signs in by emailed code</span>' : `<div class="people-actions">
          <button type="button" data-act="code">New code</button>
          <button type="button" data-act="toggle">${u.active ? 'Turn off' : 'Turn on'}</button>
          <button type="button" data-act="del" class="del">Delete</button></div>`}</td>
      </tr>`).join('');
    $('#peopleRows').querySelectorAll('button[data-act]').forEach((b) => b.addEventListener('click', async () => {
      const email = b.closest('tr').dataset.email, path = `/api/admin/users/${encodeURIComponent(email)}`;
      try {
        if (b.dataset.act === 'code') {
          if (!confirm(`Make a new login code for ${email}? Their old code stops working.`)) return;
          showCode(email, await api(`${path}/code`, { method: 'POST', body: '{}' }));
        } else if (b.dataset.act === 'toggle') {
          const on = b.textContent === 'Turn on';
          await api(path, { method: 'PATCH', body: JSON.stringify({ active: on }) });
          st(`${email} turned ${on ? 'on' : 'off'}.`, 'good');
        } else {
          if (!confirm(`Delete ${email} and their saved profile?`)) return;
          await api(path, { method: 'DELETE', body: '{}' });
          st(`${email} deleted.`, 'good');
        }
        await load();
      } catch (e) { st(e.message, 'bad'); }
    }));
  }
  $('#openPeople').addEventListener('click', async () => {
    $('#codeBox').hidden = true; st('');
    try { await load(); dlg.showModal(); } catch (e) { alert(e.message); }
  });
  $('#addPerson').addEventListener('click', async () => {
    const email = $('#newEmail').value.trim(), name = $('#newName').value.trim();
    st('Adding…');
    try {
      const r = await api('/api/admin/users', { method: 'POST', body: JSON.stringify({ email, name }) });
      showCode(r.user.email, r); st('');
      $('#newEmail').value = ''; $('#newName').value = '';
      await load();
    } catch (e) { st(e.message, 'bad'); }
  });
}

async function init() {
  try { ME = await api('/api/me'); } catch (e) {
    if (e.status === 401) return showLogin();
    throw e;
  }
  $('#app').hidden = false;
  $('#userbar').hidden = false;
  $('#whoami').textContent = ME.email;
  $('#openPeople').hidden = !ME.admin;
  $('#signOut').addEventListener('click', async () => { await api('/api/logout', { method: 'POST', body: '{}' }); location.reload(); });
  if (ME.admin) initPeople();
  META = await api('/api/meta');
  const profile = createPerson($('#profilePerson'));
  const match = createPerson($('#matchPerson'));
  await initSettings();

  document.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => setRole(b.dataset.role)));
  initBatch(profile);
  const saved = await api('/api/profile');
  setRole(saved?.role || 'bride');
  if (saved) {
    profile.set(saved);
    $('#savedState').textContent = `Saved ${new Date(saved.updatedAt).toLocaleDateString()}`;
  }

  $('#saveProfile').addEventListener('click', async () => {
    try {
      const p = profile.validate('Default profile');
      await api('/api/profile', { method: 'PUT', body: JSON.stringify({ ...p, role }) });
      $('#savedState').textContent = 'Saved just now';
      $('#compareErr').textContent = '';
    } catch (e) { $('#compareErr').textContent = e.message; }
  });

  $('#compareBtn').addEventListener('click', async () => {
    $('#compareErr').textContent = '';
    try {
      const p = profile.validate(`Default profile (${role})`);
      const q = match.validate(`Profile to match (${other(role)})`);
      const [bride, groom] = role === 'bride' ? [p, q] : [q, p];
      const m = await api('/api/match', { method: 'POST', body: JSON.stringify({ bride: { star: bride.star, pada: bride.pada }, groom: { star: groom.star, pada: groom.pada } }) });
      renderResults(m, bride, groom);
    } catch (e) { $('#compareErr').textContent = e.message; }
  });
}

init().catch((e) => { document.body.insertAdjacentHTML('afterbegin', `<p class="err">Could not start: ${esc(e.message)}</p>`); });

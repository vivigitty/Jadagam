// Read an uploaded jadhagam (image or PDF) with a vision LLM and pull out the star, pada, rasi and birth details.
// Providers: Claude (Anthropic SDK), Gemini and OpenAI (REST).
import Anthropic from '@anthropic-ai/sdk';
import { STARS, RASIS } from './stars.js';

const STAR_NAMES = STARS.slice(1).map((s) => s.en);
const RASI_NAMES = RASIS.slice(1).map((r) => r.en);
const FIELDS = ['name', 'gender', 'star', 'pada', 'rasi', 'lagna', 'birth_date', 'birth_time', 'birth_place', 'confidence', 'notes'];

const PROPS = {
  name: { type: 'string', description: "Person's name, or empty string if not shown" },
  gender: { type: 'string', enum: ['male', 'female', 'unknown'] },
  star: { type: 'string', enum: [...STAR_NAMES, 'unknown'], description: 'Janma nakshatra (natchathiram)' },
  pada: { type: 'integer', enum: [0, 1, 2, 3, 4], description: 'Nakshatra pada (padam / charanam); 0 if not shown' },
  rasi: { type: 'string', enum: [...RASI_NAMES, 'unknown'], description: 'Janma rasi (Moon sign), NOT the lagnam' },
  lagna: { type: 'string', enum: [...RASI_NAMES, 'unknown'] },
  birth_date: { type: 'string', description: 'YYYY-MM-DD in the Gregorian calendar, or empty string' },
  birth_time: { type: 'string', description: '24-hour HH:MM local time, or empty string' },
  birth_place: { type: 'string', description: 'Town/city of birth, or empty string' },
  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  notes: { type: 'string', description: 'Anything ambiguous, briefly' },
};
const SCHEMA = { type: 'object', additionalProperties: false, required: FIELDS, properties: PROPS };

// Gemini's responseSchema is an OpenAPI subset: no additionalProperties, enums only on strings.
const GEMINI_SCHEMA = {
  type: 'OBJECT',
  required: FIELDS,
  propertyOrdering: FIELDS,
  properties: Object.fromEntries(Object.entries(PROPS).map(([k, v]) => [k, {
    type: v.type.toUpperCase(),
    ...(v.description ? { description: v.description } : {}),
    ...(v.enum && v.type === 'string' ? { enum: v.enum } : {}),
  }])),
};

const PROMPT = `This is a horoscope (jadhagam / jathagam), probably in Tamil, possibly English or another Indian language.
Extract the birth details for porutham matching.

- star: the janma nakshatram (நட்சத்திரம்). Map Tamil or Sanskrit names to the closest listed name, e.g. அஸ்வினி/Ashwini → Aswini, திருவாதிரை/Ardra → Thiruvathirai, பூரட்டாதி/Purva Bhadrapada → Poorattathi, கேட்டை/Jyeshta → Kettai.
- pada: the padam/charanam (பாதம்) of the star, 1–4. Use 0 if it is not written.
- rasi: the janma rasi (ராசி, the Moon sign). Do not confuse it with the lagnam (லக்னம்). In a South Indian chart the rasi is the box containing சந் / Moon.
- birth_date: convert Tamil calendar dates only if an English date is also given; otherwise leave empty. Use YYYY-MM-DD.
- birth_time: 24-hour local time. If given as நாழிகை only, leave empty.
- Use 'unknown' or an empty string for anything you cannot read. Do not guess a star.
Reply with the JSON object only.`;

export const PROVIDERS = {
  claude: { label: 'Claude (Anthropic)', defaultModel: 'claude-opus-5-5', keyEnv: 'ANTHROPIC_API_KEY' },
  gemini: { label: 'Gemini (Google)', defaultModel: '', keyEnv: 'GEMINI_API_KEY' },
  openai: { label: 'OpenAI', defaultModel: '', keyEnv: 'OPENAI_API_KEY' },
};

export class ProviderError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const httpError = async (provider, r) => {
  let msg = `${PROVIDERS[provider].label} returned ${r.status}`;
  try { const j = await r.json(); msg += `: ${j.error?.message || JSON.stringify(j.error || j)}`; } catch { /* ignore */ }
  const status = r.status === 401 || r.status === 403 ? 401 : r.status === 429 ? 429 : 502;
  return new ProviderError(msg, status);
};

// ---------------- Claude ----------------
const claudeClient = (key) => (key ? new Anthropic({ apiKey: key }) : new Anthropic());
// Server-side refusal fallbacks are accepted on these models.
const CLAUDE_FALLBACK_MODELS = /^claude-(opus-5|opus-5-5|sonnet-5-5|fable-5)/;
const CLAUDE_EFFORT_MODELS = /^claude-(opus-(4-[5-9]|5)|sonnet-5|fable|mythos|haiku-5)/;

async function claudeExtract({ key, model, base64, mediaType }) {
  const fileBlock = mediaType === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64 } }
    : { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } };
  const params = {
    model,
    max_tokens: 16000,
    output_config: { format: { type: 'json_schema', schema: SCHEMA }, ...(CLAUDE_EFFORT_MODELS.test(model) ? { effort: 'medium' } : {}) },
    messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: PROMPT }] }],
  };
  if (CLAUDE_FALLBACK_MODELS.test(model)) {
    params.betas = ['server-side-fallback-2026-07-01'];
    params.fallbacks = 'default';
  }
  let response;
  try {
    response = await claudeClient(key).beta.messages.create(params);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || /credentials|api key|apiKey|authToken/i.test(err.message)) {
      throw new ProviderError('Claude needs an API key: add one in AI settings, or run `ant auth login` / set ANTHROPIC_API_KEY and restart.', 401);
    }
    if (err instanceof Anthropic.RateLimitError) throw new ProviderError('Rate limited by the Claude API. Try again in a minute.', 429);
    if (err instanceof Anthropic.NotFoundError) throw new ProviderError(`Claude model "${model}" was not found.`, 400);
    if (err instanceof Anthropic.APIError) throw new ProviderError(`Claude API error: ${err.message}`, 502);
    throw err;
  }
  if (response.stop_reason === 'refusal') throw new ProviderError('The model declined to read this file.', 422);
  if (response.stop_reason === 'max_tokens') throw new ProviderError('The response was cut off. Try a smaller or clearer file.', 422);
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const u = response.usage || {};
  return { text, model: response.model, usage: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0 } };
}

async function claudeModels(key) {
  const out = [];
  for await (const m of claudeClient(key).models.list()) out.push({ id: m.id, name: m.display_name });
  return out;
}

// ---------------- Gemini ----------------
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

async function geminiExtract({ key, model, base64, mediaType }) {
  if (!key) throw new ProviderError('Add a Gemini API key in AI settings (get one free at aistudio.google.com).', 401);
  const r = await fetch(`${GEMINI}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mediaType, data: base64 } }, { text: PROMPT }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: GEMINI_SCHEMA },
    }),
  });
  if (!r.ok) throw await httpError('gemini', r);
  const j = await r.json();
  const cand = j.candidates?.[0];
  if (!cand) throw new ProviderError(`Gemini returned no answer${j.promptFeedback?.blockReason ? ` (${j.promptFeedback.blockReason})` : ''}.`, 422);
  const text = (cand.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
  const u = j.usageMetadata || {};
  return { text, model: j.modelVersion || model, usage: { input: u.promptTokenCount ?? 0, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) } };
}

async function geminiModels(key) {
  if (!key) throw new ProviderError('Add a Gemini API key first.', 401);
  const r = await fetch(`${GEMINI}/models?pageSize=1000`, { headers: { 'x-goog-api-key': key } });
  if (!r.ok) throw await httpError('gemini', r);
  const j = await r.json();
  return (j.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && /gemini/.test(m.name) && !/(embedding|tts|image-generation|live|audio)/.test(m.name))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName }));
}

// ---------------- OpenAI ----------------
const OPENAI = 'https://api.openai.com/v1';

async function openaiExtract({ key, model, base64, mediaType }) {
  if (!key) throw new ProviderError('Add an OpenAI API key in AI settings.', 401);
  const file = mediaType === 'application/pdf'
    ? { type: 'input_file', filename: 'jadhagam.pdf', file_data: `data:application/pdf;base64,${base64}` }
    : { type: 'input_image', image_url: `data:${mediaType};base64,${base64}`, detail: 'high' };
  const r = await fetch(`${OPENAI}/responses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      input: [{ role: 'user', content: [file, { type: 'input_text', text: PROMPT }] }],
      text: { format: { type: 'json_schema', name: 'jadhagam', strict: true, schema: SCHEMA } },
    }),
  });
  if (!r.ok) throw await httpError('openai', r);
  const j = await r.json();
  const parts = (j.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []);
  const refusal = parts.find((p) => p.type === 'refusal');
  if (refusal) throw new ProviderError(`The model declined: ${refusal.refusal}`, 422);
  const text = parts.filter((p) => p.type === 'output_text').map((p) => p.text).join('');
  const u = j.usage || {};
  return { text, model: j.model || model, usage: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0 } };
}

async function openaiModels(key) {
  if (!key) throw new ProviderError('Add an OpenAI API key first.', 401);
  const r = await fetch(`${OPENAI}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) throw await httpError('openai', r);
  const j = await r.json();
  return (j.data || [])
    .map((m) => m.id)
    .filter((id) => /^(gpt-|o\d|chatgpt)/.test(id) && !/(audio|realtime|transcribe|tts|search|image|embedding|instruct|codex)/.test(id))
    .sort()
    .map((id) => ({ id, name: id }));
}

// ---------------- public API ----------------
const IMPL = {
  claude: { extract: claudeExtract, models: claudeModels },
  gemini: { extract: geminiExtract, models: geminiModels },
  openai: { extract: openaiExtract, models: openaiModels },
};

export async function listModels(provider, key) {
  if (!IMPL[provider]) throw new ProviderError(`Unknown provider ${provider}`);
  return IMPL[provider].models(key);
}

/**
 * @param {{provider: string, key?: string, model: string}} cfg
 * @param {string} base64 file content
 * @param {string} mediaType e.g. image/jpeg, application/pdf
 */
export async function extractJadhagam(cfg, base64, mediaType) {
  const impl = IMPL[cfg.provider];
  if (!impl) throw new ProviderError(`Unknown provider ${cfg.provider}`);
  if (!cfg.model) throw new ProviderError('Choose a model in AI settings.');
  const started = Date.now();
  const out = await impl.extract({ key: cfg.key, model: cfg.model, base64, mediaType });

  let data;
  try {
    data = JSON.parse(out.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new ProviderError('The model did not return readable JSON. Try again or pick another model.', 502);
  }
  const star = STAR_NAMES.indexOf(data.star) + 1 || null;
  const rasi = RASI_NAMES.indexOf(data.rasi) + 1 || null;
  const lagna = RASI_NAMES.indexOf(data.lagna) + 1 || null;
  const pada = [1, 2, 3, 4].includes(Number(data.pada)) ? Number(data.pada) : null;
  return {
    ...data, star, rasi, lagna, pada,
    meta: { provider: cfg.provider, model: out.model, usage: out.usage, ms: Date.now() - started },
  };
}

// Parse free-text "Star - Padham" values such as "UTTHIRAM -4", "MOOLAM", "Mrigaseerisham - 2".
import { STARS, RASIS, rasiOf } from './stars.js';

// Common spellings (Tamil, Sanskrit and English transliterations). Matching is done on a folded key,
// so small variations (th/t, dh/d, ee/i, oo/u, doubled letters) are already covered.
const ALIASES = {
  Aswini: ['aswini', 'ashwini', 'asvini', 'aswathi', 'ashvini', 'asuvini'],
  Bharani: ['bharani', 'barani', 'bharini'],
  Karthigai: ['karthigai', 'karthikai', 'kirthigai', 'krithigai', 'kiruthigai', 'karthika', 'krithika', 'krittika', 'kirthika', 'kruthika'],
  Rohini: ['rohini', 'rohani'],
  Mirugasirisham: ['mirugasirisham', 'mirugaseerisham', 'mrigaseerisham', 'mrigasirisham', 'mrigasira', 'mrigashira', 'mrigasheersham', 'mrigaseersham', 'mirugaseeridam', 'mrigasirsha', 'mrigashirsha', 'mirugasheersham', 'makayiram', 'mrigasheersha'],
  Thiruvathirai: ['thiruvathirai', 'thiruvadhirai', 'thiruvathira', 'arudra', 'ardra', 'aadhirai', 'athirai', 'aathirai'],
  Punarpoosam: ['punarpoosam', 'punarpusam', 'punarpoosham', 'punarvasu', 'punarvasam', 'punartham'],
  Poosam: ['poosam', 'pusam', 'poosham', 'pushya', 'pushyam', 'pooyam'],
  Ayilyam: ['ayilyam', 'aayilyam', 'ayilya', 'aslesha', 'ashlesha', 'ayilam', 'ayiliyam'],
  Magam: ['magam', 'makam', 'magha', 'maham', 'makha', 'magham'],
  Pooram: ['pooram', 'puram', 'purvaphalguni', 'poorvaphalguni', 'pubba', 'pooraphalguni'],
  Uthiram: ['uthiram', 'utthiram', 'uthram', 'uthiraam', 'uttaraphalguni', 'utharaphalguni', 'uthraphalguni'],
  Hastham: ['hastham', 'hasta', 'hastha', 'astham', 'atham', 'hastam'],
  Chithirai: ['chithirai', 'chithira', 'chitra', 'chithra', 'chitrai', 'sithirai', 'chithrai'],
  Swathi: ['swathi', 'swati', 'svati', 'swadhi', 'suvathi', 'chothi', 'swathy'],
  Visakam: ['visakam', 'visagam', 'vishakam', 'vishagam', 'vishakha', 'visakha', 'visaka', 'vishaka'],
  Anusham: ['anusham', 'anusam', 'anuradha', 'anizham', 'anushum'],
  Kettai: ['kettai', 'ketai', 'jyeshta', 'jyeshtha', 'jyestha', 'triketta', 'kaettai'],
  Moolam: ['moolam', 'mulam', 'moola', 'mula'],
  Pooradam: ['pooradam', 'puradam', 'pooraadam', 'pooratam', 'purvashada', 'poorvashada', 'purvashadha', 'poorvashadha', 'pooradam'],
  Uthiradam: ['uthiradam', 'utthiradam', 'uthradam', 'uthiraadam', 'uttarashada', 'uttarashadha', 'utharashada'],
  Thiruvonam: ['thiruvonam', 'tiruvonam', 'thiruonam', 'sravanam', 'shravanam', 'sravana', 'shravana', 'onam'],
  Avittam: ['avittam', 'avitam', 'dhanishta', 'dhanishtha', 'danishta', 'shravishta'],
  Sathayam: ['sathayam', 'sadayam', 'sadhayam', 'chathayam', 'chadayam', 'sathaiyam', 'shatabhisha', 'satabhisha', 'shathabhisha', 'sathabhisham'],
  Poorattathi: ['poorattathi', 'poorattadhi', 'purattathi', 'poorattadi', 'pooruruttathi', 'purvabhadra', 'poorvabhadra', 'purvabhadrapada', 'poorvabhadrapada', 'pooratathi'],
  Uthirattathi: ['uthirattathi', 'uthirattadhi', 'uthrattathi', 'uthirattadi', 'uttarabhadra', 'uttarabhadrapada', 'utharabhadra', 'uthratathi', 'uthiratathi'],
  Revathi: ['revathi', 'revati', 'revathy'],
};

/** Fold spelling variants onto one key. */
export const fold = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '')
  .replace(/th/g, 't').replace(/dh/g, 'd').replace(/sh/g, 's').replace(/zh/g, 'l').replace(/bh/g, 'b')
  .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v').replace(/y$/, 'i')
  .replace(/(.)\1+/g, '$1');

const LOOKUP = new Map();
for (const s of STARS.slice(1)) {
  for (const a of [s.en, ...(ALIASES[s.en] || [])]) {
    const k = fold(a);
    const prev = LOOKUP.get(k);
    if (prev && prev !== s.n) throw new Error(`Star alias clash: ${a} (${s.en} vs ${STARS[prev].en})`);
    LOOKUP.set(k, s.n);
  }
}

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

/** Closest star for an unknown name, offered only as a hint in the error message. */
function suggest(k) {
  let best = null;
  for (const [alias, n] of LOOKUP) {
    const d = lev(k, alias);
    if (!best || d < best.d) best = { d, n };
  }
  return best && best.d <= Math.max(2, Math.floor(k.length / 4)) ? STARS[best.n].en : null;
}

const PADA_WORDS = /\b(padham|padam|pada|paadham|paadam|patham|pad|p)\b\.?/gi;

/**
 * Parse a "Star - Padham" cell.
 * Returns { status: 'Completed' | 'Completed with Assumption' | 'Error', star, pada, remark }.
 */
export function parseStarPadham(raw) {
  const text = String(raw ?? '').replace(/ /g, ' ').trim();
  if (!text) return { status: 'Error', remark: 'Star - Padham is blank.' };
  if (/https?:\/\/|www\./i.test(text)) return { status: 'Error', remark: `Not a star name (looks like a link): ${text}` };

  // Pull out a padham number, written after the star ("Moolam - 2", "Moolam 2", "Moolam (2)", "Moolam padham 2").
  const cleaned = text.replace(PADA_WORDS, ' ');
  const nums = cleaned.match(/\d+/g) || [];
  if (nums.length > 1) return { status: 'Error', remark: `More than one number in "${text}"; cannot tell the padham.` };
  const namePart = cleaned.replace(/\d+/g, ' ');
  const k = fold(namePart);
  if (!k) return { status: 'Error', remark: `No star name in "${text}".` };
  const star = LOOKUP.get(k);
  if (!star) {
    const hint = suggest(k);
    return { status: 'Error', remark: `Unknown star name "${namePart.replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim()}".${hint ? ` Did you mean ${hint}?` : ''}` };
  }
  if (nums.length === 1) {
    const pada = Number(nums[0]);
    if (!(pada >= 1 && pada <= 4)) return { status: 'Error', star, remark: `Padham ${nums[0]} is not valid (must be 1–4).` };
    return { status: 'Completed', star, pada, remark: '' };
  }
  const s = STARS[star];
  const r1 = rasiOf(star, 1), split = [2, 3, 4].map((p) => rasiOf(star, p)).filter((r) => r !== r1);
  let remark = `Padham not given; assumed padham 1 (${RASIS[r1].en} rasi).`;
  if (split.length) remark += ` ${s.en} padhams ${[2, 3, 4].filter((p) => rasiOf(star, p) !== r1).join(', ')} fall in ${RASIS[split[0]].en}, so the rasi-based poruthams may differ.`;
  return { status: 'Completed with Assumption', star, pada: 1, remark };
}

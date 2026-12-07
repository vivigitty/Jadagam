// Patthu Porutham scoring, implementing patthu_porutham_rules.md.
// Inputs: bride and groom as { star: 1..27, pada: 1..4 }. Moon sign is derived from star + pada.

import { STARS, RASIS, S, rasiOf, nadiOf } from './stars.js';

const UTHAMAM = 1, MADHYAMAM = 0.5, ADHAMAM = 0;
const grade = (score) => (score >= 1 ? 'Uthamam' : score > 0 ? 'Madhyamam' : 'Porutham illai');
const names = (...xs) => xs.map(S);
const inList = (list, star) => list.includes(STARS[star].en);

export const starCount = (bride, groom) => ((groom - bride + 27) % 27) + 1;
export const rasiCount = (bride, groom) => ((groom - bride + 12) % 12) + 1;

// ---------- 3.1 Eka Rasi order (shared by Dina and Rasi) ----------
const EKA_RASI_GROOM_REJECT = ['Bharani', 'Avittam', 'Poosam'];
const EKA_RASI_BRIDE_FIRST_OK = ['Sathayam', 'Aswini', 'Hastham', 'Swathi', 'Karthigai', 'Pooradam', 'Rohini', 'Magam'];

/** Returns null when the order is acceptable, else a reason string. */
function ekaRasiProblem(b, g) {
  if (inList(EKA_RASI_GROOM_REJECT, g.star)) {
    return `Same sign, and the groom's star ${STARS[g.star].en} is rejected in Eka Rasi even when it comes first.`;
  }
  const qb = (b.star - 1) * 4 + b.pada;
  const qg = (g.star - 1) * 4 + g.pada;
  if (qb < qg) {
    // Bride's star/pada comes first.
    if (inList(EKA_RASI_BRIDE_FIRST_OK, b.star) || inList(EKA_RASI_BRIDE_FIRST_OK, g.star)) return null;
    return "Same sign, and the bride's star/pada comes before the groom's (undesirable).";
  }
  return null;
}

// ---------- 3.1 Dina ----------
const DINA_GOOD = [2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24, 26];
const EKA_NAK_UTHAMAM = ['Rohini', 'Thiruvathirai', 'Magam', 'Hastham', 'Visakam', 'Thiruvonam', 'Uthirattathi', 'Revathi'];
const EKA_NAK_MADHYAMAM = ['Aswini', 'Karthigai', 'Mirugasirisham', 'Punarpoosam', 'Poosam', 'Pooram', 'Uthiram', 'Chithirai', 'Anusham', 'Pooradam', 'Uthiradam'];
const VADHA_EXCEPTIONS = [
  ['Thiruvathirai', 'Uthiram'], ['Pooram', 'Anusham'], ['Poosam', 'Chithirai'], ['Punarpoosam', 'Hastham'],
  ['Poorattathi', 'Rohini'], ['Uthiradam', 'Revathi'], ['Moolam', 'Poorattathi'], ['Bharani', 'Poosam'],
].map(([b, g]) => names(b, g));

function dina(b, g, ctx) {
  const count = ctx.count;
  const notes = [];
  let score, reason;
  if (b.star === g.star) {
    const st = STARS[b.star].en;
    if (EKA_NAK_UTHAMAM.includes(st)) score = UTHAMAM;
    else if (EKA_NAK_MADHYAMAM.includes(st)) score = MADHYAMAM;
    else score = ADHAMAM;
    reason = `Same star (Eka Nakshatram): ${st} is ${grade(score)} as a shared star.`;
    if (ctx.sameRasi && b.pada < g.pada) notes.push("Same star: the bride's pada comes before the groom's (undesirable per Eka Rasi order).");
  } else if (count === 27) {
    score = ctx.sameRasi ? UTHAMAM : ADHAMAM;
    reason = ctx.sameRasi ? 'Count 27, both in the same sign: Uthamam.' : 'Count 27 with different signs: rejected.';
  } else if (count === 7) {
    const exc = VADHA_EXCEPTIONS.some(([xb, xg]) => xb === b.star && xg === g.star);
    score = exc ? UTHAMAM : ADHAMAM;
    reason = exc ? 'Count 7 (Vadha), but this pair is a listed auspicious exception.' : 'Count 7 (Vadha): rejected.';
  } else {
    score = DINA_GOOD.includes(count) ? UTHAMAM : ADHAMAM;
    reason = `Count ${count} ${score ? 'is' : 'is not'} in the Dina list.`;
  }
  if (b.star !== g.star && ctx.sameRasi && count !== 27) {
    const p = ekaRasiProblem(b, g);
    if (p && score > 0) { score = ADHAMAM; reason += ` ${p}`; }
  }
  if (count === 10) notes.push('10th star (Karma) from the bride.');
  if (count === 19) notes.push('19th star (Anujanma) from the bride.');
  if (count === 22) notes.push(g.pada === 4 ? '22nd star, 4th pada (Vainasikam): to be avoided.' : '22nd star (Vainasika) from the bride.');
  if (b.star === S('Hastham') && ctx.brideRasi === 6 && g.star === S('Punarpoosam') && g.pada <= 3) {
    notes.push('K p.150: bride Hastham (Kanni) with groom Punarpoosam (Mithunam) may be joined, as both sign lords are Mercury.');
  }
  return { score, reason, notes };
}

// ---------- 3.2 Gana ----------
const GANA = {
  Deva: { Deva: 1, Manushya: 0.5, Rakshasa: 0 },
  Manushya: { Deva: 1, Manushya: 1, Rakshasa: 0.5 },
  Rakshasa: { Deva: 0, Manushya: 0, Rakshasa: 0 },
};
function gana(b, g) {
  const gb = STARS[b.star].gana, gg = STARS[g.star].gana;
  const score = GANA[gb][gg];
  const notes = gb === 'Manushya' && gg === 'Rakshasa' ? ['½ only if the other poruthams support the match.'] : [];
  return { score, reason: `Bride ${gb}, groom ${gg}.`, notes };
}

// ---------- 3.3 Mahendra ----------
const MAHENDRA = [4, 7, 10, 13, 16, 19, 22, 25];
function mahendra(b, g, ctx) {
  const score = MAHENDRA.includes(ctx.count) ? 1 : 0;
  return { score, reason: `Count ${ctx.count} ${score ? 'is' : 'is not'} in the Mahendra list.` };
}

// ---------- 3.4 Sthree Deergham ----------
function sthree(b, g, ctx) {
  const c = ctx.count;
  const score = c > 13 ? 1 : c >= 10 ? 0.5 : 0;
  const notes = score === 0 && c > 7 ? ['Some accept any count above 7 (J, K).'] : [];
  return { score, reason: `Count ${c}: ${c > 13 ? 'above 13' : c >= 10 ? 'in 10–13' : '9 or less'}.`, notes };
}

// ---------- 3.5 Yoni ----------
const YONI_ENEMIES = [['Horse', 'Buffalo'], ['Elephant', 'Lion'], ['Goat', 'Monkey'], ['Snake', 'Mongoose'], ['Dog', 'Deer'], ['Rat', 'Cat'], ['Cow', 'Tiger']];
function yoni(b, g) {
  const sb = STARS[b.star], sg = STARS[g.star];
  const desc = `Bride ${sb.yoni} (${sb.yoniGender}), groom ${sg.yoni} (${sg.yoniGender}).`;
  if (YONI_ENEMIES.some(([x, y]) => (sb.yoni === x && sg.yoni === y) || (sb.yoni === y && sg.yoni === x))) {
    return { score: 0, reason: `${desc} Enemy animals.` };
  }
  const key = sg.yoniGender + sb.yoniGender; // groom, bride
  const score = { MF: 1, FF: 1, MM: 0.5, FM: 0 }[key];
  const notes = sb.en === 'Uthiradam' || sg.en === 'Uthiradam' ? ["Uthiradam's male marking is not from the books."] : [];
  return { score, reason: `${desc} Groom ${sg.yoniGender === 'M' ? 'male' : 'female'}, bride ${sb.yoniGender === 'M' ? 'male' : 'female'}.`, notes };
}

// ---------- 3.6 Rasi ----------
const R = (n) => RASIS.findIndex((r) => r && r.en === n);
const ANUKOOLA_6 = [['Mesham', 'Kanni'], ['Dhanusu', 'Rishabam'], ['Thulam', 'Meenam'], ['Kumbam', 'Kadagam'], ['Mithunam', 'Viruchigam']].map(([a, b]) => [R(a), R(b)]);
const BAD_7 = [['Kadagam', 'Magaram'], ['Simmam', 'Kumbam']].map(([a, b]) => [R(a), R(b)]);
const GOOD_12_BRIDE = ['Rishabam', 'Kadagam', 'Kanni', 'Viruchigam', 'Magaram', 'Meenam'].map(R);

function rasi(b, g, ctx) {
  const rb = ctx.brideRasi, rg = ctx.groomRasi, rc = ctx.rasiCount;
  let score, reason;
  switch (rc) {
    case 1: {
      const p = ekaRasiProblem(b, g);
      score = p ? 0 : 1;
      reason = p ? p : 'Same sign (Eka Rasi), order acceptable.';
      break;
    }
    case 7: {
      const bad = BAD_7.some(([x, y]) => (rb === x && rg === y) || (rb === y && rg === x));
      score = bad ? 0 : 1;
      reason = bad ? '7th, but Kadagam–Magaram / Simmam–Kumbam is excluded.' : '7th sign.';
      break;
    }
    case 9: case 10: case 11: score = 1; reason = `${rc}th sign.`; break;
    case 3: case 4: case 5: score = 0.5; reason = `${rc}th sign: passable.`; break;
    case 2: case 8: score = 0; reason = `${rc === 2 ? '2nd' : '8th'} sign.`; break;
    case 6: {
      const ok = ANUKOOLA_6.some(([x, y]) => rb === x && rg === y);
      score = ok ? 1 : 0;
      reason = ok ? '6th, but an Anukoola Shashtashtakam (friendly) pair.' : '6th sign, not a friendly pair.';
      break;
    }
    case 12: {
      const ok = GOOD_12_BRIDE.includes(rb);
      score = ok ? 1 : 0;
      reason = ok ? `12th, accepted as the bride's sign is ${RASIS[rb].en}.` : '12th sign.';
      break;
    }
  }
  return { score, reason: `Rasi count ${rc}. ${reason}` };
}

// ---------- 3.7 Rasi Adhipathi ----------
const REL = {
  Sun: { F: ['Moon', 'Mars', 'Jupiter'], N: ['Mercury'], E: ['Venus', 'Saturn'] },
  Moon: { F: ['Sun', 'Mercury'], N: ['Mars', 'Jupiter', 'Venus', 'Saturn'], E: [] },
  Mars: { F: ['Sun', 'Moon', 'Jupiter'], N: ['Venus', 'Saturn'], E: ['Mercury'] },
  Mercury: { F: ['Sun', 'Venus'], N: ['Mars', 'Jupiter', 'Saturn'], E: ['Moon'] },
  Jupiter: { F: ['Sun', 'Moon', 'Mars'], N: ['Saturn'], E: ['Mercury', 'Venus'] },
  Venus: { F: ['Mercury', 'Saturn'], N: ['Mars', 'Jupiter'], E: ['Sun', 'Moon'] },
  Saturn: { F: ['Mercury', 'Venus'], N: ['Jupiter'], E: ['Sun', 'Moon', 'Mars'] },
};
const relOf = (a, b) => (REL[a].F.includes(b) ? 'F' : REL[a].E.includes(b) ? 'E' : 'N');
const REL_NAME = { F: 'friend', N: 'neutral', E: 'enemy' };

function adhipathi(b, g, ctx) {
  const lb = RASIS[ctx.brideRasi].lord, lg = RASIS[ctx.groomRasi].lord;
  if (lb === lg) return { score: 1, reason: `Same lord (${lb}).` };
  const r1 = relOf(lb, lg), r2 = relOf(lg, lb);
  const combo = [r1, r2].sort().join('');
  const score = { FF: 1, FN: 1, EF: 0.5, NN: 0.5, EN: 0, EE: 0 }[combo];
  const notes = combo === 'NN' ? ['Neutral + neutral = ½ is an assumption (K silent; J gives 0).'] : [];
  return { score, reason: `${lb} sees ${lg} as ${REL_NAME[r1]}; ${lg} sees ${lb} as ${REL_NAME[r2]}.`, notes };
}

// ---------- 3.8 Vasya ----------
const VASYA = {
  Mesham: ['Simmam', 'Viruchigam'], Rishabam: ['Kadagam', 'Thulam'], Mithunam: ['Kanni'],
  Kadagam: ['Viruchigam', 'Dhanusu'], Simmam: ['Magaram'], Kanni: ['Rishabam', 'Meenam'],
  Thulam: ['Magaram'], Viruchigam: ['Kadagam', 'Kanni'], Dhanusu: ['Meenam'],
  Magaram: ['Kumbam'], Kumbam: ['Meenam'], Meenam: ['Magaram'],
};
function vasya(b, g, ctx) {
  const rb = RASIS[ctx.brideRasi].en, rg = RASIS[ctx.groomRasi].en;
  if (VASYA[rb].includes(rg)) return { score: 1, reason: `${rg} is vasya to the bride's ${rb}.` };
  if (VASYA[rg].includes(rb)) return { score: 0.5, reason: `Only the groom's list (${rg}) has the bride's sign ${rb}.` };
  return { score: 0, reason: `Neither ${rb} nor ${rg} is in the other's vasya list.` };
}

// ---------- 3.9 Rajju ----------
const RAJJU_PART = { Siro: 'Head', Kanda: 'Neck', Udhara: 'Stomach', Thodai: 'Thigh', Paada: 'Foot' };
const RAJJU_FEAR = { Siro: "husband's life", Kanda: "wife's life", Udhara: 'loss of children', Thodai: 'poverty', Paada: 'wandering, separation' };
function rajju(b, g) {
  const rb = STARS[b.star].rajju, rg = STARS[g.star].rajju;
  if (rb === rg) return { score: 0, reason: `Both in ${rb} rajju (${RAJJU_PART[rb]}). Traditional fear: ${RAJJU_FEAR[rb]}.` };
  return { score: 1, reason: `Bride ${rb} (${RAJJU_PART[rb]}), groom ${rg} (${RAJJU_PART[rg]}): different groups.` };
}

// ---------- 3.10 Vedha ----------
const VEDHA = [
  ['Aswini', 'Kettai'], ['Bharani', 'Anusham'], ['Karthigai', 'Visakam'], ['Rohini', 'Swathi'],
  ['Thiruvathirai', 'Thiruvonam'], ['Punarpoosam', 'Uthiradam'], ['Poosam', 'Pooradam'], ['Ayilyam', 'Moolam'],
  ['Magam', 'Revathi'], ['Pooram', 'Uthirattathi'], ['Uthiram', 'Poorattathi'], ['Hastham', 'Sathayam'],
  ['Mirugasirisham', 'Chithirai'], ['Mirugasirisham', 'Avittam'], ['Chithirai', 'Avittam'],
].map(([a, b]) => names(a, b));
function vedha(b, g) {
  const hit = VEDHA.some(([x, y]) => (b.star === x && g.star === y) || (b.star === y && g.star === x));
  return hit
    ? { score: 0, reason: `${STARS[b.star].en} – ${STARS[g.star].en} is a Vedha pair.` }
    : { score: 1, reason: 'Not a listed Vedha pair.' };
}

export const PORUTHAMS = [
  { key: 'dina', en: 'Dina', ta: 'தினப் பொருத்தம்', about: 'Health, daily wellbeing', fn: dina, essential: true },
  { key: 'gana', en: 'Gana', ta: 'கணப் பொருத்தம்', about: 'Temperament', fn: gana, essential: true },
  { key: 'mahendra', en: 'Mahendra', ta: 'மகேந்திரப் பொருத்தம்', about: 'Children, prosperity', fn: mahendra },
  { key: 'sthree', en: 'Sthree Deergham', ta: 'ஸ்திரீ தீர்க்கம்', about: "Bride's long-term welfare", fn: sthree },
  { key: 'yoni', en: 'Yoni', ta: 'யோனிப் பொருத்தம்', about: 'Physical compatibility', fn: yoni, essential: true },
  { key: 'rasi', en: 'Rasi', ta: 'ராசிப் பொருத்தம்', about: 'Family harmony, lineage', fn: rasi, essential: true },
  { key: 'adhipathi', en: 'Rasi Adhipathi', ta: 'ராசி அதிபதி', about: 'Friendship of sign lords', fn: adhipathi },
  { key: 'vasya', en: 'Vasya', ta: 'வசியப் பொருத்தம்', about: 'Mutual attraction', fn: vasya },
  { key: 'rajju', en: 'Rajju', ta: 'ரஜ்ஜுப் பொருத்தம்', about: 'Longevity of the marriage (most critical)', fn: rajju, essential: true, critical: true },
  { key: 'vedha', en: 'Vedha', ta: 'வேதைப் பொருத்தம்', about: 'Mutual affliction (critical)', fn: vedha, critical: true },
];

const SPECIAL_STARS = ['Mirugasirisham', 'Magam', 'Swathi', 'Anusham'];
const BRIDE_STAR_BELIEFS = {
  Moolam: 'father-in-law', Ayilyam: 'mother-in-law', Kettai: "husband's elder brother", Visakam: "husband's younger brother",
};

function validate(p, who) {
  const star = Number(p?.star), pada = Number(p?.pada);
  if (!(star >= 1 && star <= 27)) throw new Error(`${who}: star must be 1–27`);
  if (!(pada >= 1 && pada <= 4)) throw new Error(`${who}: pada must be 1–4`);
  return { star, pada };
}

/** Score a bride/groom pair. Returns the ten results, total, verdict and side checks. */
export function matchPorutham(brideIn, groomIn) {
  const b = validate(brideIn, 'Bride'), g = validate(groomIn, 'Groom');
  const brideRasi = rasiOf(b.star, b.pada), groomRasi = rasiOf(g.star, g.pada);
  const ctx = {
    count: starCount(b.star, g.star),
    rasiCount: rasiCount(brideRasi, groomRasi),
    brideRasi, groomRasi, sameRasi: brideRasi === groomRasi,
  };

  const results = PORUTHAMS.map((p) => {
    const r = p.fn(b, g, ctx);
    return { key: p.key, en: p.en, ta: p.ta, about: p.about, essential: !!p.essential, critical: !!p.critical,
      score: r.score, grade: grade(r.score), reason: r.reason, notes: r.notes || [] };
  });
  const total = results.reduce((s, r) => s + r.score, 0);
  const by = Object.fromEntries(results.map((r) => [r.key, r]));
  const essentialsFailed = results.filter((r) => r.essential && r.score === 0).map((r) => r.en);

  let verdict;
  if (by.rajju.score === 0) verdict = { level: 'reject', text: 'Rejected on Rajju' };
  else if (by.vedha.score === 0) verdict = { level: 'reject', text: 'Rejected on Vedha' };
  else if (essentialsFailed.length === 0) verdict = { level: 'ok', text: 'Acceptable: all five essential poruthams present' };
  else verdict = { level: 'warn', text: `Not recommended: ${essentialsFailed.join(', ')} missing` };

  // Section 6 checks outside the ten
  const nb = nadiOf(b.star), ng = nadiOf(g.star);
  const nadi = nb === ng
    ? { ok: false, text: `Both in the ${nb} Nadi${nb === 'Middle' ? ' (sharing the middle Nadi is especially unfavourable)' : ''}.` }
    : { ok: true, text: `Different Nadis (bride ${nb}, groom ${ng}).` };

  const advisories = [];
  const special = [b.star, g.star].map((s) => STARS[s].en).filter((n) => SPECIAL_STARS.includes(n));
  if (special.length) {
    advisories.push(`Special star (${[...new Set(special)].join(', ')}): K says marriage may proceed even without checking porutham. This overrides the verdict, so confirm how your family treats it.`);
  }
  const belief = BRIDE_STAR_BELIEFS[STARS[b.star].en];
  if (belief) advisories.push(`Traditional belief about the bride's star ${STARS[b.star].en} (affects ${belief}). K says it does not take effect when the charts are otherwise sound.`);

  return {
    bride: { ...b, rasi: brideRasi, starName: STARS[b.star].en, starTa: STARS[b.star].ta, rasiName: RASIS[brideRasi].en, rasiTa: RASIS[brideRasi].ta },
    groom: { ...g, rasi: groomRasi, starName: STARS[g.star].en, starTa: STARS[g.star].ta, rasiName: RASIS[groomRasi].en, rasiTa: RASIS[groomRasi].ta },
    count: ctx.count, rasiCount: ctx.rasiCount,
    results, total, max: 10, verdict, essentialsFailed, nadi, advisories,
  };
}

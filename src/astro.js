// Birth details -> sidereal (Lahiri) Moon star/pada/rasi, Lagna, and an indicative Chevvai Dosham check.
import * as A from 'astronomy-engine';
import { STARS, RASIS } from './stars.js';

const norm = (x) => ((x % 360) + 360) % 360;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** Lahiri (Chitrapaksha) ayanamsa in degrees, anchored to the Swiss Ephemeris epoch (1956-03-21). */
export function lahiriAyanamsa(date) {
  const T = (A.MakeTime(date).tt) / 36525; // centuries from J2000 (TT)
  const P = (t) => 5029.0966 * t + 1.11113 * t * t; // general precession in longitude, arcsec
  const T0 = (2435553.5 - 2451545.0) / 36525;
  return 23.245524743 + (P(T) - P(T0)) / 3600;
}

/** Convert a wall-clock time in an IANA zone to a UTC Date (handles historical offsets/DST). */
export function zonedToUtc(dateStr, timeStr, timeZone) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const offsetAt = (ms) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
  };
  let utc = wall - offsetAt(wall);
  utc = wall - offsetAt(utc); // second pass settles DST edges
  return new Date(utc);
}

/** Same, with a fixed UTC offset in hours (e.g. 5.5). */
export function offsetToUtc(dateStr, timeStr, offsetHours) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - offsetHours * 3600_000);
}

const tropicalLon = (body, date) => {
  if (body === 'Moon') return A.EclipticGeoMoon(date).lon;
  return A.Ecliptic(A.GeoVector(body, date, true)).elon;
};

function ascendant(date, lat, lon) {
  const lst = norm(A.SiderealTime(date) * 15 + lon); // local apparent sidereal time, degrees
  const T = A.MakeTime(date).tt / 36525;
  const eps = rad(23.4392911 - 0.0130042 * T);
  const th = rad(lst), phi = rad(lat);
  return norm(deg(Math.atan2(Math.cos(th), -(Math.sin(th) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)))));
}

const signOf = (lon) => Math.floor(lon / 30) + 1;
const houseFrom = (fromSign, sign) => ((sign - fromSign + 12) % 12) + 1;

/** Indicative Chevvai (Angaraka) Dosham per section 6.1 (Mars only; aspects are not evaluated). */
function chevvai(signs) {
  const mars = signs.Mars;
  const DOSHA_HOUSES = [2, 4, 7, 8, 12];
  const from = {
    Lagna: houseFrom(signs.Lagna, mars),
    Moon: houseFrom(signs.Moon, mars),
    Venus: houseFrom(signs.Venus, mars),
  };
  const hits = Object.entries(from).filter(([, h]) => DOSHA_HOUSES.includes(h)).map(([k, h]) => `${h}th from ${k}`);
  if (!hits.length) return { present: false, text: 'No: Mars is not in house 2, 4, 7, 8 or 12 from Lagna, Moon or Venus.' };

  const name = (n) => RASIS[n].en;
  const ex = [];
  if ([4, 5].includes(signs.Lagna)) ex.push(`Lagna is ${name(signs.Lagna)}`);
  if ([1, 8, 10, 5, 11].includes(mars)) ex.push(`Mars in ${name(mars)}`);
  if ([4, 5, 9, 12].includes(mars)) ex.push(`Mars in a friend's sign (${name(mars)})`);
  const hl = from.Lagna;
  const houseEx = { 2: [3, 6], 4: [1, 8], 7: [4, 10], 8: [9, 12], 12: [2, 7] };
  if (houseEx[hl]?.includes(mars)) ex.push(`Mars in the ${hl}th in ${name(mars)}`);
  if ([8, 12].includes(hl) && [1, 5, 8, 10].includes(mars)) ex.push(`Mars in the ${hl}th in ${name(mars)}`);
  if (signs.Jupiter === mars) ex.push('Mars joined with Jupiter');
  if (signs.Moon === mars) ex.push('Mars joined with Moon');
  for (const p of ['Sun', 'Mercury', 'Saturn']) if (signs[p] === mars) ex.push(`Mars joined with ${p}`);
  const lordName = RASIS[mars].lord;
  if (signs[lordName] && [1, 4, 5, 7, 9, 10].includes(houseFrom(signs.Lagna, signs[lordName]))) {
    ex.push(`Lord of Mars's sign (${lordName}) in a kendra/trikona from Lagna`);
  }
  if (ex.length) return { present: false, cancelled: true, text: `Mars is ${hits.join(', ')}, but cancelled: ${[...new Set(ex)].join('; ')}.` };
  return { present: true, text: `Yes: Mars is ${hits.join(', ')}. (Aspects and Rahu/Ketu are not checked; confirm with an astrologer.)` };
}

/** Full computation from a UTC instant and location. */
export function computeChart(utcDate, lat, lon) {
  const ayan = lahiriAyanamsa(utcDate);
  const bodies = ['Moon', 'Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const sid = Object.fromEntries(bodies.map((b) => [b, norm(tropicalLon(b, utcDate) - ayan)]));
  const hasPlace = Number.isFinite(lat) && Number.isFinite(lon);
  if (hasPlace) sid.Lagna = norm(ascendant(utcDate, lat, lon) - ayan);

  const moon = sid.Moon;
  const nakSpan = 360 / 27;
  const star = Math.floor(moon / nakSpan) + 1;
  const pada = Math.floor((moon % nakSpan) / (nakSpan / 4)) + 1;
  const signs = Object.fromEntries(Object.entries(sid).map(([k, v]) => [k, signOf(v)]));

  return {
    utc: utcDate.toISOString(),
    ayanamsa: ayan,
    moonLongitude: moon,
    star, pada, rasi: signs.Moon,
    starName: STARS[star].en, starTa: STARS[star].ta,
    rasiName: RASIS[signs.Moon].en, rasiTa: RASIS[signs.Moon].ta,
    lagna: hasPlace ? signs.Lagna : null,
    lagnaName: hasPlace ? RASIS[signs.Lagna].en : null,
    planets: Object.fromEntries(Object.entries(sid).map(([k, v]) => [k, { lon: +v.toFixed(3), sign: signOf(v), signName: RASIS[signOf(v)].en }])),
    chevvai: hasPlace ? chevvai(signs) : null,
    // Warn when the Moon is near a pada boundary: a few minutes' error in birth time could change it.
    nearBoundary: Math.min(moon % (nakSpan / 4), nakSpan / 4 - (moon % (nakSpan / 4))) < 0.1,
  };
}

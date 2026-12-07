import test from 'node:test';
import assert from 'node:assert/strict';
import { matchPorutham } from '../src/porutham.js';
import { S, rasiOf } from '../src/stars.js';
import { computeChart, zonedToUtc } from '../src/astro.js';

test('worked example in section 5: Rohini bride, Hastham groom = 5.5, rejected on Rajju', () => {
  const r = matchPorutham({ star: S('Rohini'), pada: 1 }, { star: S('Hastham'), pada: 1 });
  const by = Object.fromEntries(r.results.map((x) => [x.key, x.score]));
  assert.deepEqual(by, { dina: 0, gana: 1, mahendra: 1, sthree: 0.5, yoni: 0, rasi: 0.5, adhipathi: 1, vasya: 0.5, rajju: 0, vedha: 1 });
  assert.equal(r.count, 10);
  assert.equal(r.rasiCount, 5);
  assert.equal(r.total, 5.5);
  assert.equal(r.verdict.level, 'reject');
});

test('rasi of split stars', () => {
  assert.equal(rasiOf(S('Karthigai'), 1), 1);
  assert.equal(rasiOf(S('Karthigai'), 2), 2);
  assert.equal(rasiOf(S('Poorattathi'), 4), 12);
  assert.equal(rasiOf(S('Revathi'), 4), 12);
});

test('Vadha exception scores Dina 1', () => {
  const r = matchPorutham({ star: S('Thiruvathirai'), pada: 1 }, { star: S('Uthiram'), pada: 2 });
  assert.equal(r.count, 7);
  assert.equal(r.results.find((x) => x.key === 'dina').score, 1);
});

test('Vedha pair rejects', () => {
  const r = matchPorutham({ star: S('Aswini'), pada: 1 }, { star: S('Kettai'), pada: 1 });
  assert.equal(r.results.find((x) => x.key === 'vedha').score, 0);
});

test('timezone conversion and Moon star', () => {
  const utc = zonedToUtc('2000-01-01', '17:30', 'Asia/Kolkata');
  assert.equal(utc.toISOString(), '2000-01-01T12:00:00.000Z');
  const c = computeChart(utc, 13.08, 80.27);
  // Moon at J2000 noon is ~223.3 tropical -> ~199.5 sidereal: Swathi pada 4, Thulam
  assert.equal(c.starName, 'Swathi');
  assert.equal(c.rasiName, 'Thulam');
});

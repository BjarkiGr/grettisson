// Smoke test for the view-from-Earth module: geocentric vectors,
// retrograde detection, and the conjunction and opposition
// finders. Every assertion is pinned to a real, dated
// astronomical event.
// Run: node projects/solar-system/test/sky-smoke.mjs
import { dateToJD } from '../src/astro.js';
import { PLANETS, bodyById } from '../src/bodies.js';
import {
  geocentric, vecLength, wrap360, lonDelta, separationDeg,
  eclipticCoords, apparentPath, retrogradeSpans,
  findConjunctions, findOppositions
} from '../src/sky.js';

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

const iso = (jd) => new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10);
const earth = bodyById('earth');
const earthEl = earth.el;
const others = PLANETS.filter((p) => p.id !== 'earth');
const byId = (id) => bodyById(id);

// 1. Angle helpers.
check('wrap360 wraps negatives', wrap360(-90) === 270);
check('wrap360 wraps over 360', Math.abs(wrap360(450) - 90) < 1e-12);
check('lonDelta is the short way round', Math.abs(lonDelta(350, 10) - 20) < 1e-12);
check('lonDelta is symmetric', Math.abs(lonDelta(10, 350) - lonDelta(350, 10)) < 1e-12);
check('separationDeg of identical vectors is 0',
  separationDeg({ x: 1, y: 2, z: 3 }, { x: 1, y: 2, z: 3 }) < 1e-12);
check('separationDeg of opposite vectors is 180',
  Math.abs(separationDeg({ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }) - 180) < 1e-9);
check('separationDeg of perpendicular vectors is 90',
  Math.abs(separationDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }) - 90) < 1e-9);

// 2. Earth's own geocentric position is the zero vector.
const jd = dateToJD(new Date('2024-06-21T00:00:00Z'));
check('Earth seen from Earth is at the origin', vecLength(geocentric(jd, earthEl, earthEl)) < 1e-12);

// 3. Mars stays in its real geocentric distance band.
const marsVec = geocentric(jd, byId('mars').el, earthEl);
check('Mars is never closer than 0.3 AU to Earth', vecLength(marsVec) > 0.3);
check('Mars is never farther than 2.7 AU from Earth', vecLength(marsVec) < 2.7);

// 4. Ecliptic coordinates are in range.
const { lon, lat } = eclipticCoords(marsVec);
check('ecliptic longitude is in [0, 360)', lon >= 0 && lon < 360);
check('ecliptic latitude is in [-90, 90]', lat >= -90 && lat <= 90);

// 5. The 2020 Great Conjunction. Jupiter and Saturn came within
//    about 0.1 degrees (6 arcminutes) on 21-22 December 2020 —
//    the closest they have been since 1623.
const conj = findConjunctions(
  dateToJD(new Date('2020-12-01T00:00:00Z')), others, earthEl, 60, 1, 0.5
);
const great = conj.find((c) => c.a === 'jupiter' && c.b === 'saturn');
check('Great Conjunction of 2020 is found', !!great);
if (great) {
  check(`Great Conjunction date is late Dec 2020 (got ${iso(great.jd)})`,
    great.jd >= dateToJD(new Date('2020-12-18T00:00:00Z')) &&
    great.jd <= dateToJD(new Date('2020-12-26T00:00:00Z')));
  check(`Great Conjunction separation under 0.2 deg (got ${great.sep.toFixed(3)})`,
    great.sep < 0.2);
}

// 6. Mars retrograde. Mars was stationary in early September
//    2020 and again in mid November, retrograde in between.
const spans = retrogradeSpans(
  dateToJD(new Date('2020-01-01T00:00:00Z')), byId('mars').el, earthEl, 730, 1460
);
check(`Mars has retrograde spans in 2020-21 (got ${spans.length})`, spans.length >= 1);
if (spans.length) {
  const s = spans[0];
  check(`Mars retrograde starts in Aug-Oct 2020 (got ${iso(s.startJD)})`,
    s.startJD >= dateToJD(new Date('2020-08-01T00:00:00Z')) &&
    s.startJD <= dateToJD(new Date('2020-10-15T00:00:00Z')));
  check(`Mars retrograde ends in Oct-Dec 2020 (got ${iso(s.endJD)})`,
    s.endJD >= dateToJD(new Date('2020-10-15T00:00:00Z')) &&
    s.endJD <= dateToJD(new Date('2020-12-31T00:00:00Z')));
  const dur = s.endJD - s.startJD;
  check(`Mars retrograde lasts 60-90 days (got ${dur.toFixed(0)})`, dur > 60 && dur < 90);
}

// 7. Mercury, an inner planet, behaves differently from Mars. Its
//    synodic period is 116 days, so it goes retrograde several
//    times a year — but each episode is only a few weeks, never
//    one long stretch like Mars's.
const mercurySpans = retrogradeSpans(
  dateToJD(new Date('2024-01-01T00:00:00Z')), byId('mercury').el, earthEl, 365, 1460
);
const mercuryTotal = mercurySpans.reduce((n, s) => n + (s.endJD - s.startJD), 0);
const mercuryLongest = mercurySpans.reduce((n, s) => Math.max(n, s.endJD - s.startJD), 0);
check(`Mercury goes retrograde several times a year (got ${mercurySpans.length} spans)`,
  mercurySpans.length >= 2);
check(`no single Mercury retrograde lasts over 30 days (got ${mercuryLongest.toFixed(0)})`,
  mercuryLongest < 30);
check(`Mercury retrograde total stays under 100 days (got ${mercuryTotal.toFixed(0)})`,
  mercuryTotal < 100);

// 8. Known oppositions. These are published dates.
const EXPECTED_OPPOSITIONS = [
  ['jupiter', '2021-08-20'],
  ['saturn', '2021-08-02'],
  ['neptune', '2021-09-14'],
  ['uranus', '2021-11-05'],
  ['mars', '2022-12-08']
];
const opps = findOppositions(
  dateToJD(new Date('2021-01-01T00:00:00Z')), others, earthEl, 730, 1
);
for (const [id, date] of EXPECTED_OPPOSITIONS) {
  check(`${id} opposition on ${date} is found`,
    !!opps.find((o) => o.id === id && iso(o.jd) === date));
}

// 9. An opposition really does put the planet near its closest.
const marsOpp = opps.find((o) => o.id === 'mars');
check(`Mars opposition distance is small (${marsOpp ? marsOpp.dist.toFixed(3) : 'n/a'} AU)`,
  !!marsOpp && marsOpp.dist < 0.7);

// 10. Events come back sorted, and conjunctions are deduplicated
//     rather than reported once per sample.
check('oppositions are sorted by date',
  opps.every((o, i) => i === 0 || opps[i - 1].jd <= o.jd));

const conjLong = findConjunctions(
  dateToJD(new Date('2020-12-01T00:00:00Z')), others, earthEl, 400, 2, 1.0
);
const lastSeen = new Map();
let dupes = 0;
for (const c of conjLong) {
  const key = `${c.a}|${c.b}`;
  const prev = lastSeen.get(key);
  if (prev !== undefined && c.jd - prev < 15) dupes++;
  lastSeen.set(key, c.jd);
}
check(`conjunctions are deduplicated (${dupes} too-close repeats)`, dupes === 0);

// 11. apparentPath returns the requested number of samples.
const path = apparentPath(jd, byId('mars').el, earthEl, 365, 100);
check('apparentPath returns steps+1 points', path.length === 101);
check('apparentPath progress runs 0..1',
  path[0].t === 0 && Math.abs(path[100].t - 1) < 1e-12);
check('apparentPath spans the requested days',
  Math.abs((path[100].jd - path[0].jd) - 365) < 1e-9);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
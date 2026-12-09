// Smoke test for the Solar System ephemeris: the Kepler solver,
// the JPL element set, and the positions they produce. The
// assertions are checked against real, published astronomical
// events rather than against the code's own output.
// Run: node projects/solar-system/test/astro-smoke.mjs
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  J2000, AU_KM, dateToJD, jdToDate, centuriesSinceJ2000,
  solveKepler, heliocentric, orbitPath
} from '../src/astro.js';
import { PLANETS, BODIES, bodyById } from '../src/bodies.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

const earth = bodyById('earth');
const mars = bodyById('mars');

// 1. Files are all present.
for (const f of ['index.html', 'package.json', 'README.md',
  'styles/main.css', 'src/astro.js', 'src/bodies.js', 'src/sky.js',
  'src/camera.js', 'src/display.js', 'src/scene.js', 'src/render.js',
  'src/ui.js', 'src/main.js']) {
  check(`exists: ${f}`, existsSync(path.join(dir, f)));
}

// 2. Julian Date round-trips.
const jdNow = dateToJD(new Date('2024-02-14T12:00:00Z'));
check('JD round-trips to the same instant',
  Math.abs(jdToDate(jdNow).getTime() - Date.parse('2024-02-14T12:00:00Z')) < 2000);
check('J2000 epoch is JD 2451545.0', Math.abs(J2000 - 2451545.0) < 1e-9);
check('centuriesSinceJ2000 is zero at the epoch',
  Math.abs(centuriesSinceJ2000(J2000)) < 1e-12);
check('AU is the IAU value', Math.abs(AU_KM - 149597870.7) < 1e-6);

// 3. The Kepler solver actually solves Kepler's equation.
let worstResidual = 0;
for (const e of [0, 0.0167, 0.0934, 0.206, 0.249, 0.5, 0.9]) {
  for (let M = -6; M <= 6; M += 0.37) {
    const E = solveKepler(M, e);
    let m = M % (2 * Math.PI);
    if (m > Math.PI) m -= 2 * Math.PI;
    if (m < -Math.PI) m += 2 * Math.PI;
    worstResidual = Math.max(worstResidual, Math.abs(E - e * Math.sin(E) - m));
  }
}
check(`Kepler residual < 1e-10 across e=0..0.9 (worst ${worstResidual.toExponential(1)})`,
  worstResidual < 1e-10);
check('circular orbit: E === M', Math.abs(solveKepler(1.234, 0) - 1.234) < 1e-12);

// 4. Earth really is at perihelion at the start of 2000.
//    Earth reached perihelion on 3 Jan 2000 at 0.98329 AU.
const rJ2000 = (() => {
  const p = heliocentric(dateToJD(new Date('2000-01-01T12:00:00Z')), earth.el);
  return Math.hypot(p.x, p.y, p.z);
})();
check(`Earth at perihelion at J2000 (${rJ2000.toFixed(5)} AU)`,
  Math.abs(rJ2000 - 0.98329) < 0.0005);

// 5. Earth's distance stays inside the real perihelion/aphelion band.
//    Perihelion 147.10M km = 0.98329 AU, aphelion 152.10M km = 1.01671 AU.
let rMin = Infinity, rMax = -Infinity;
for (let d = 0; d < 365; d += 1) {
  const p = heliocentric(dateToJD(new Date('2023-01-01T00:00:00Z')) + d, earth.el);
  const r = Math.hypot(p.x, p.y, p.z);
  rMin = Math.min(rMin, r);
  rMax = Math.max(rMax, r);
}
check(`Earth perihelion ~0.9833 AU (got ${rMin.toFixed(5)})`, Math.abs(rMin - 0.98329) < 0.0005);
check(`Earth aphelion ~1.0167 AU (got ${rMax.toFixed(5)})`, Math.abs(rMax - 1.01671) < 0.0005);

// 6. Kepler's third law: every element set implies a real period.
const EXPECTED_PERIOD_DAYS = {
  mercury: 87.97, venus: 224.70, earth: 365.26, mars: 686.98,
  jupiter: 4332.6, saturn: 10759, uranus: 30687, neptune: 60190, pluto: 90560
};
for (const pl of PLANETS) {
  const implied = Math.pow(pl.el.a, 1.5) * 365.25;
  const expected = EXPECTED_PERIOD_DAYS[pl.id];
  const err = Math.abs(implied - expected) / expected;
  check(`${pl.id}: period within 1% of ${expected} d (got ${implied.toFixed(0)})`, err < 0.01);
}

// 7. A full orbit really does return to the same place.
const jdA = dateToJD(new Date('2020-03-01T00:00:00Z'));
const pA = heliocentric(jdA, earth.el);
const pB = heliocentric(jdA + 365.256, earth.el);
check('Earth returns after one sidereal year',
  Math.hypot(pA.x - pB.x, pA.y - pB.y, pA.z - pB.z) < 0.01);

// 8. Positions are continuous — no jumps when stepping time.
let maxStep = 0;
let prev = heliocentric(jdA, mars.el);
for (let d = 1; d <= 30; d++) {
  const p = heliocentric(jdA + d, mars.el);
  maxStep = Math.max(maxStep, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z));
  prev = p;
}
check(`Mars moves smoothly day to day (max step ${maxStep.toFixed(4)} AU)`,
  maxStep < 0.05);

// 9. orbitPath closes and contains the live position.
const track = orbitPath(jdA, earth.el, 200);
check('orbitPath is closed', track.length === 201);
check('orbitPath starts and ends together',
  Math.hypot(track[0].x - track[200].x, track[0].y - track[200].y, track[0].z - track[200].z) < 1e-9);
let minDistToPath = Infinity;
for (const pt of track) {
  minDistToPath = Math.min(minDistToPath, Math.hypot(pt.x - pA.x, pt.y - pA.y, pt.z - pA.z));
}
check(`Earth sits on its own orbit path (${minDistToPath.toFixed(4)} AU away)`,
  minDistToPath < 0.02);

// 10. Element sanity across the whole set.
for (const pl of PLANETS) {
  check(`${pl.id}: 0 <= e < 1`, pl.el.e >= 0 && pl.el.e < 1);
  check(`${pl.id}: a > 0`, pl.el.a > 0);
  check(`${pl.id}: has all rate fields`,
    ['aDot', 'eDot', 'incDot', 'LDot', 'periDot', 'nodeDot'].every((k) => typeof pl.el[k] === 'number'));
}

// 11. Body data is complete and unique.
check('BODIES is Sun + 9 planets', BODIES.length === 10);
check('Sun is first', BODIES[0].id === 'sun');
check('ids are unique', new Set(BODIES.map((b) => b.id)).size === BODIES.length);
check('bodyById finds Earth', bodyById('earth') === earth);
check('bodyById returns null for junk', bodyById('nope') === null);
for (const pl of PLANETS) {
  check(`${pl.id}: has physical data`,
    pl.radiusKm > 0 && pl.massKg > 0 && typeof pl.tempC === 'number' && typeof pl.tilt === 'number');
}
const moonCount = PLANETS.reduce((n, p) => n + (p.moons ? p.moons.length : 0), 0);
check(`22 moons defined (got ${moonCount})`, moonCount === 22);
check('Triton orbits backwards', bodyById('neptune').moons[0].periodDays < 0);

// 12. No secrets and no network calls anywhere in the source.
const srcDir = path.join(dir, 'src');
let clean = true;
for (const name of ['astro.js', 'bodies.js', 'sky.js', 'camera.js',
  'display.js', 'scene.js', 'render.js', 'ui.js', 'main.js']) {
  const src = readFileSync(path.join(srcDir, name), 'utf8');
  if (/apiKey|api[_-]?key|secret|password|token/i.test(src)) {
    clean = false; console.log(`  secret-looking string in ${name}`);
  }
  if (/fetch\(|XMLHttpRequest|https?:\/\//i.test(src)) {
    clean = false; console.log(`  network call in ${name}`);
  }
}
check('no secrets and no network calls in src/', clean);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
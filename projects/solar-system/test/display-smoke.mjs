// Smoke test for the display layer: distance compression, body
// sizing, the 3D camera and projection, and the scene builder.
// Run: node projects/solar-system/test/display-smoke.mjs
import {
  makeCamera, cameraBasis, project, focalLength, orbitCamera,
  zoomCamera, clamp, screenRadius, MIN_PITCH, MAX_PITCH
} from '../src/camera.js';
import {
  DEFAULT_SETTINGS, scaleDistance, scalePoint, bodyRadiusAU,
  equatorialBasis, moonOrbitRadius, moonPosition, ringRadii, EARTH_RADIUS_KM
} from '../src/display.js';
import { Scene } from '../src/scene.js';
import { dateToJD } from '../src/astro.js';
import { PLANETS, SUN, bodyById } from '../src/bodies.js';

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

const settings = { ...DEFAULT_SETTINGS };

// 1. clamp.
check('clamp holds low', clamp(-5, 0, 10) === 0);
check('clamp holds high', clamp(50, 0, 10) === 10);
check('clamp passes through', clamp(5, 0, 10) === 5);

// 2. Distance compression.
check('compression 1 is true scale', Math.abs(scaleDistance(4, 1) - 4) < 1e-12);
check('compression is monotonic', scaleDistance(2, 0.5) < scaleDistance(20, 0.5));
check('compression pulls the outer system in', scaleDistance(30, 0.55) < 30);
check('compression keeps 1 AU at 1 AU', scaleDistance(1, 0.55) === 1);
check('compression of zero distance is zero', scaleDistance(0, 0.55) === 0);

// 3. scalePoint preserves direction and pins the Sun.
const p = scalePoint({ x: 3, y: 4, z: 0 }, 0.55);
check('scalePoint keeps the direction', Math.abs(p.x / p.y - 3 / 4) < 1e-12);
check('scalePoint shortens a far point', Math.hypot(p.x, p.y, p.z) < 5);
const origin = scalePoint({ x: 0, y: 0, z: 0 }, 0.55);
check('scalePoint pins the origin', origin.x === 0 && origin.y === 0 && origin.z === 0);

// 4. Body sizing.
check('Earth is one unit before scaling',
  Math.abs(bodyRadiusAU({ radiusKm: EARTH_RADIUS_KM }, settings) - settings.sizeScale) < 1e-12);
check('Jupiter is bigger than Earth',
  bodyRadiusAU(bodyById('jupiter'), settings) > bodyRadiusAU(bodyById('earth'), settings));
check('Mercury is smaller than Earth',
  bodyRadiusAU(bodyById('mercury'), settings) < bodyRadiusAU(bodyById('earth'), settings));
check('the Sun is capped in exaggerated mode', bodyRadiusAU(SUN, settings) <= 0.12);
// True sizes means the real radius in AU, with no exaggeration —
// so everything gets smaller, not bigger.
const trueSettings = { ...settings, trueSizes: true };
check('true sizes give Earth its real radius in AU',
  Math.abs(bodyRadiusAU(bodyById('earth'), trueSettings) - 6371 / 149597870.7) < 1e-15);
check('true sizes shrink Jupiter',
  bodyRadiusAU(bodyById('jupiter'), trueSettings) < bodyRadiusAU(bodyById('jupiter'), settings));
check('true sizes shrink the Sun below the cap',
  bodyRadiusAU(SUN, trueSettings) < bodyRadiusAU(SUN, settings));
check('every body has a positive radius',
  PLANETS.every((pl) => bodyRadiusAU(pl, settings) > 0));

// 5. The Sun's corona must not swallow Mercury's orbit.
const sunR = bodyRadiusAU(SUN, settings);
const mq = scalePoint({ x: 0.387, y: 0, z: 0 }, settings.compression);
const mercuryR = Math.hypot(mq.x, mq.y, mq.z);
check(`Sun corona stays inside Mercury's orbit (${(sunR * 4).toFixed(3)} < ${mercuryR.toFixed(3)})`,
  sunR * 4 < mercuryR);

// 6. Equatorial basis is orthonormal.
for (const pl of PLANETS) {
  const b = equatorialBasis(pl.tilt);
  const dotUV = b.u.x * b.v.x + b.u.y * b.v.y + b.u.z * b.v.z;
  check(`${pl.id}: equatorial basis is orthonormal`,
    Math.abs(dotUV) < 1e-12 &&
    Math.abs(Math.hypot(b.u.x, b.u.y, b.u.z) - 1) < 1e-12 &&
    Math.abs(Math.hypot(b.v.x, b.v.y, b.v.z) - 1) < 1e-12);
}
// Uranus is tipped 98 degrees, so its plane is nearly vertical.
const uranusB = equatorialBasis(bodyById('uranus').tilt);
check('Uranus equatorial plane is nearly perpendicular to the ecliptic',
  Math.abs(uranusB.normal.z) < 0.2);

// 7. Moons stay outside their planet.
for (const pl of PLANETS) {
  if (!pl.moons) continue;
  const planetR = bodyRadiusAU(pl, settings);
  for (const m of pl.moons) {
    check(`${pl.id}/${m.id}: orbit is outside the planet`,
      moonOrbitRadius(pl, m, settings) > planetR);
  }
}

// 8. moonPosition really orbits at the requested radius.
const earthPl = bodyById('earth');
const moon = earthPl.moons[0];
const pos0 = { x: 1, y: 0, z: 0 };
const m0 = moonPosition(pos0, earthPl, moon, 0, settings);
const r0 = Math.hypot(m0.x - pos0.x, m0.y - pos0.y, m0.z - pos0.z);
check('moon sits at the computed orbit radius',
  Math.abs(r0 - moonOrbitRadius(earthPl, moon, settings)) < 1e-9);
const m1 = moonPosition(pos0, earthPl, moon, moon.periodDays, settings);
check('moon returns after one period',
  Math.hypot(m1.x - m0.x, m1.y - m0.y, m1.z - m0.z) < 1e-6);

// 9. Rings are ordered, outside the planet, and carry a colour.
for (const pl of PLANETS) {
  if (!pl.rings) continue;
  const rr = ringRadii(pl, settings);
  check(`${pl.id}: rings are ordered`, rr.inner < rr.outer);
  check(`${pl.id}: rings start outside the planet`, rr.inner > bodyRadiusAU(pl, settings));
  check(`${pl.id}: rings carry a colour`, typeof rr.color === 'string' && rr.color.startsWith('#'));
}

// 10. Camera projection.
const cam = makeCamera({ distance: 10, pitch: 0.5, yaw: 0.8 });
const basis = cameraBasis(cam);
const vp = { width: 800, height: 600, cx: 400, cy: 300 };
const focal = focalLength(vp, cam.fov);

check('focal length is positive', focal > 0);
check('the eye sits one camera-distance from the target',
  Math.abs(Math.hypot(
    basis.eye.x - cam.target.x, basis.eye.y - cam.target.y, basis.eye.z - cam.target.z
  ) - 10) < 1e-9);
check('basis vectors are unit length',
  Math.abs(Math.hypot(basis.right.x, basis.right.y, basis.right.z) - 1) < 1e-9 &&
  Math.abs(Math.hypot(basis.up.x, basis.up.y, basis.up.z) - 1) < 1e-9 &&
  Math.abs(Math.hypot(basis.fwd.x, basis.fwd.y, basis.fwd.z) - 1) < 1e-9);
check('basis vectors are mutually perpendicular',
  Math.abs(basis.right.x * basis.fwd.x + basis.right.y * basis.fwd.y + basis.right.z * basis.fwd.z) < 1e-9 &&
  Math.abs(basis.up.x * basis.fwd.x + basis.up.y * basis.fwd.y + basis.up.z * basis.fwd.z) < 1e-9);

// The target itself must project to the centre of the screen.
const centre = project(cam.target, basis, vp, focal);
check('the target projects to the screen centre',
  !!centre && Math.abs(centre.x - vp.cx) < 1e-6 && Math.abs(centre.y - vp.cy) < 1e-6);
check('the target depth equals the camera distance',
  !!centre && Math.abs(centre.depth - 10) < 1e-6);

// Behind the camera must return null, not a mirrored point.
const behind = project({
  x: cam.target.x - basis.fwd.x * 50,
  y: cam.target.y - basis.fwd.y * 50,
  z: cam.target.z - basis.fwd.z * 50
}, basis, vp, focal);
check('a point behind the camera projects to null', behind === null);

// Looking straight down the pole must not produce a NaN basis.
const poleCam = makeCamera({ distance: 10, pitch: Math.PI / 2 - 0.001, yaw: 0 });
const poleBasis = cameraBasis(poleCam);
check('the pole camera basis is finite',
  [poleBasis.right, poleBasis.up, poleBasis.fwd].every((v) =>
    Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)));

// 11. Camera controls respect their limits.
const c2 = makeCamera({ distance: 10 });
orbitCamera(c2, 0.1, 100);
check('pitch is clamped below the pole', c2.pitch <= MAX_PITCH);
orbitCamera(c2, 0.1, -1000);
check('pitch is clamped above the pole', c2.pitch >= MIN_PITCH);
zoomCamera(c2, 0.0001);
check('zoom respects minDistance', c2.distance >= c2.minDistance);
zoomCamera(c2, 1e9);
check('zoom respects maxDistance', c2.distance <= c2.maxDistance);

// 12. screenRadius never drops below the floor.
check('screenRadius respects the floor', screenRadius(0.0001, { scale: 0.01 }, 3) === 3);
check('screenRadius scales with depth', screenRadius(1, { scale: 10 }, 1) === 10);

// 13. The scene builder.
const scene = new Scene(settings);
const jd = dateToJD(new Date('2024-06-21T00:00:00Z'));
const built = scene.build(jd);
check('scene has Sun + 9 planets', built.drawables.length === 10);
check('the Sun is at the origin',
  built.drawables[0].pos.x === 0 && built.drawables[0].pos.y === 0 && built.drawables[0].pos.z === 0);
check('the Sun is flagged as a star', built.drawables[0].isStar === true);

const dists = built.drawables.slice(1).map((d) => Math.hypot(d.pos.x, d.pos.y, d.pos.z));
check('planets are ordered by distance from the Sun',
  dists.every((d, i) => i === 0 || dists[i - 1] < d));
check('every planet has an orbit polyline',
  built.drawables.slice(1).every((d) => d.orbit.length === 201));

const moonTotal = built.drawables.reduce((n, d) => n + d.moons.length, 0);
check(`scene carries all 22 moons (got ${moonTotal})`, moonTotal === 22);

const noMoons = new Scene({ ...settings, showMoons: false });
check('moons can be switched off',
  noMoons.build(jd).drawables.reduce((n, d) => n + d.moons.length, 0) === 0);

// 14. The orbit cache is reused for small date changes and
//     rebuilt after a big drift or a compression change.
const cached = scene.orbitCache.get('earth');
scene.build(jd + 1);
check('orbit cache is reused for a small drift', scene.orbitCache.get('earth') === cached);
scene.build(jd + 500);
check('orbit cache is rebuilt after a large drift', scene.orbitCache.get('earth') !== cached);

const scene2 = new Scene({ ...settings, compression: 0.8 });
scene2.build(jd);
const a = scene2.orbitCache.get('earth');
scene2.settings.compression = 0.4;
scene2.build(jd + 1);
check('orbit cache is rebuilt when compression changes', scene2.orbitCache.get('earth') !== a);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
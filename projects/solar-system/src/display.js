// =========================================================
// Solar System — display scaling.
//
// True scale is useless on a screen. Neptune sits 30 AU out
// while Earth is 1 AU and the Sun is only 0.0047 AU across, so
// at a zoom that shows the whole system the inner planets are
// invisible specks buried in a few pixels of Sun.
//
// So heliocentric distances are compressed with a power law and
// body sizes get their own exaggerated scale. Both are pure
// functions of the settings, which keeps the renderer dumb and
// the whole thing testable.
// =========================================================

import { AU_KM, DEG } from './astro.js';

/** Earth's radius — the unit every body size is measured in. */
export const EARTH_RADIUS_KM = 6371;

/** Renderer settings and their defaults. */
export const DEFAULT_SETTINGS = {
  compression: 0.55,   // power applied to heliocentric distance
  sizeScale: 0.022,    // display units per compressed Earth radius
  moonSpread: 0.7,     // how far moons sit from their planet
  trueSizes: false,
  showOrbits: true,
  showLabels: true,
  showMoons: true,
  showBelts: true,
  showTrails: true,
  showGrid: true,
  showStars: true
};

/**
 * Compress a heliocentric distance. A compression of 1 is true
 * scale; lower values pull the outer planets inward.
 */
export function scaleDistance(rAU, compression) {
  return Math.pow(Math.max(0, rAU), compression);
}

/**
 * Apply the radial compression to a position while keeping its
 * direction. The Sun stays pinned at the origin.
 */
export function scalePoint(p, compression) {
  const r = Math.hypot(p.x, p.y, p.z);
  if (r < 1e-12) return { x: 0, y: 0, z: 0 };
  const k = scaleDistance(r, compression) / r;
  return { x: p.x * k, y: p.y * k, z: p.z * k };
}

/**
 * Display radius of a body, in the same compressed units that
 * scalePoint produces.
 *
 * With trueSizes the body gets its real radius in AU and nothing
 * is exaggerated — every planet becomes a speck, which is the
 * point, because it shows how empty the system actually is. The
 * renderer's minimum pixel size keeps them visible and
 * clickable regardless.
 */
export function bodyRadiusAU(body, settings) {
  if (settings.trueSizes) return body.radiusKm / AU_KM;

  const rRel = body.radiusKm / EARTH_RADIUS_KM;
  const r = Math.pow(rRel, 0.42) * settings.sizeScale;
  // The Sun is capped so its corona never washes out Mercury's
  // orbit, which is the closest one there is.
  return body.type === 'star' ? Math.min(r, 0.12) : r;
}

/**
 * Orthonormal basis of a planet's equatorial plane, tilted away
 * from the ecliptic by its axial tilt. Moons and rings live in
 * this plane, which is why Uranus's moons ride around it
 * sideways rather than flat.
 */
export function equatorialBasis(tiltDeg) {
  const t = tiltDeg * DEG;
  return {
    u: { x: 1, y: 0, z: 0 },
    v: { x: 0, y: Math.cos(t), z: Math.sin(t) },
    normal: { x: 0, y: -Math.sin(t), z: Math.cos(t) }
  };
}

/**
 * Display orbit radius of a moon, as a multiple of its planet's
 * display radius. The true ratio is compressed so the whole
 * system stays readable, with a floor that keeps a moon from
 * sitting inside its planet.
 */
export function moonOrbitRadius(planet, moon, settings) {
  const planetR = bodyRadiusAU(planet, settings);
  const ratio = moon.aKm / planet.radiusKm;
  const spread = planetR * Math.pow(ratio, 0.5) * settings.moonSpread;
  return Math.max(planetR * 1.5, spread);
}

/**
 * Position of a moon on a circular orbit inside its planet's
 * equatorial plane. A negative period runs backwards, which is
 * how Triton actually orbits Neptune.
 */
export function moonPosition(planetPos, planet, moon, jd, settings) {
  const basis = equatorialBasis(planet.tilt || 0);
  const r = moonOrbitRadius(planet, moon, settings);
  const theta = (2 * Math.PI * jd) / moon.periodDays;
  const c = Math.cos(theta) * r;
  const s = Math.sin(theta) * r;
  return {
    x: planetPos.x + basis.u.x * c + basis.v.x * s,
    y: planetPos.y + basis.u.y * c + basis.v.y * s,
    z: planetPos.z + basis.u.z * c + basis.v.z * s
  };
}

/**
 * Display radii of a ring system, as multiples of the planet's
 * display radius. Rings keep their true proportions — they are
 * small enough that compressing them would look wrong.
 *
 * The colour travels with the radii so the renderer has
 * everything it needs from one object.
 */
export function ringRadii(planet, settings) {
  const planetR = bodyRadiusAU(planet, settings);
  return {
    inner: planetR * (planet.rings.innerKm / planet.radiusKm),
    outer: planetR * (planet.rings.outerKm / planet.radiusKm),
    color: planet.rings.color
  };
}
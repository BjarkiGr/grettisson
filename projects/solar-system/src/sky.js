// =========================================================
// Solar System — the view from Earth.
//
// Everything here is derived from astro.js: geocentric vectors,
// the apparent path a planet traces against the stars (which is
// where retrograde motion comes from), and the conjunctions and
// oppositions worth announcing.
//
// Pure maths, no DOM, so Node can unit-test it.
// =========================================================

import { heliocentric, DEG } from './astro.js';

/** Vector from Earth to a body at a given Julian Date. */
export function geocentric(jd, el, earthEl) {
  const body = heliocentric(jd, el);
  const earth = heliocentric(jd, earthEl);
  return { x: body.x - earth.x, y: body.y - earth.y, z: body.z - earth.z };
}

/** Distance of a vector, in AU. */
export function vecLength(v) {
  return Math.hypot(v.x, v.y, v.z);
}

/** Wrap degrees into [0, 360). */
export function wrap360(deg) {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
}

/** Ecliptic longitude and latitude of a vector, both in degrees. */
export function eclipticCoords(v) {
  const lon = Math.atan2(v.y, v.x) / DEG;
  const lat = Math.asin(Math.max(-1, Math.min(1, v.z / vecLength(v)))) / DEG;
  return { lon: wrap360(lon), lat };
}

/** Smallest absolute difference between two longitudes, in degrees. */
export function lonDelta(a, b) {
  const d = Math.abs(wrap360(a) - wrap360(b)) % 360;
  return d > 180 ? 360 - d : d;
}

/** Angle between two vectors in degrees — the separation on the sky. */
export function separationDeg(v1, v2) {
  const dot = (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) /
    (vecLength(v1) * vecLength(v2));
  return Math.acos(Math.max(-1, Math.min(1, dot))) / DEG;
}

/**
 * Sample the apparent geocentric path of a body across a span of
 * days. Each point carries its sky position plus a 0..1 progress
 * value, so a renderer can colour the track by time and the
 * retrograde loops stand out.
 */
export function apparentPath(jdStart, el, earthEl, spanDays, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const jd = jdStart + (spanDays * i) / steps;
    const v = geocentric(jd, el, earthEl);
    const { lon, lat } = eclipticCoords(v);
    pts.push({ jd, lon, lat, dist: vecLength(v), t: i / steps });
  }
  return pts;
}

/**
 * Detect retrograde stretches: intervals where a planet's
 * geocentric longitude runs backwards against the stars.
 *
 * Returns [{ startJD, endJD }] in Julian Dates.
 */
export function retrogradeSpans(jdStart, el, earthEl, spanDays, steps) {
  const pts = apparentPath(jdStart, el, earthEl, spanDays, steps);
  const spans = [];
  let open = null;
  let prev = null;

  for (const p of pts) {
    if (prev !== null) {
      // Unwrap the longitude so the 0/360 seam is not misread
      // as a huge forward jump.
      let d = p.lon - prev.lon;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      if (d < 0) {
        if (!open) open = { startJD: prev.jd, endJD: p.jd };
        else open.endJD = p.jd;
      } else if (open) {
        spans.push(open);
        open = null;
      }
    }
    prev = p;
  }
  if (open) spans.push(open);
  return spans;
}

/**
 * Scan forward for close approaches between pairs of planets as
 * seen from Earth.
 *
 * Returns the closest-approach events sorted by date, each with
 * the pair, the date and the separation in degrees.
 */
export function findConjunctions(jdStart, planets, earthEl, spanDays, stepDays, thresholdDeg) {
  const events = [];
  const step = Math.max(0.25, stepDays);

  const sepAt = (jd, a, b) => separationDeg(
    geocentric(jd, a.el, earthEl),
    geocentric(jd, b.el, earthEl)
  );

  for (let i = 0; i < spanDays; i += step) {
    const jd = jdStart + i;
    for (let a = 0; a < planets.length; a++) {
      for (let b = a + 1; b < planets.length; b++) {
        const sep = sepAt(jd, planets[a], planets[b]);
        if (sep <= thresholdDeg) {
          // Refine around this sample to find the true minimum
          // rather than reporting wherever the grid landed.
          let best = { jd, sep };
          for (let k = -step; k <= step; k += step / 8) {
            const s2 = sepAt(jd + k, planets[a], planets[b]);
            if (s2 < best.sep) best = { jd: jd + k, sep: s2 };
          }
          events.push({
            a: planets[a].id, b: planets[b].id,
            nameA: planets[a].name, nameB: planets[b].name,
            jd: best.jd, sep: best.sep
          });
        }
      }
    }
  }

  // Collapse runs of samples that caught the same approach.
  const collapsed = [];
  for (const ev of events) {
    const last = collapsed[collapsed.length - 1];
    if (last && last.a === ev.a && last.b === ev.b && Math.abs(last.jd - ev.jd) < Math.max(step * 5, 15)) {
      if (ev.sep < last.sep) collapsed[collapsed.length - 1] = ev;
    } else {
      collapsed.push(ev);
    }
  }
  return collapsed.sort((x, y) => x.jd - y.jd);
}

/**
 * Find oppositions: a planet directly opposite the Sun as seen
 * from Earth. That is when an outer planet is closest and best
 * placed for observation.
 *
 * Geometrically, at opposition Earth sits between the Sun and the
 * planet, so the planet's geocentric longitude equals Earth's
 * heliocentric longitude — the two point the same way.
 */
export function findOppositions(jdStart, planets, earthEl, spanDays, stepDays) {
  const events = [];
  const step = Math.max(0.5, stepDays);

  // Longitude offset between the planet and the direction away
  // from the Sun as seen from Earth. Zero at opposition.
  const offsetAt = (jd, pl) => {
    const earth = heliocentric(jd, earthEl);
    const earthLon = wrap360(Math.atan2(earth.y, earth.x) / DEG);
    const v = geocentric(jd, pl.el, earthEl);
    const planetLon = wrap360(Math.atan2(v.y, v.x) / DEG);
    return { delta: lonDelta(earthLon, planetLon), dist: vecLength(v) };
  };

  for (let i = 0; i < spanDays; i += step) {
    const jd = jdStart + i;
    for (const pl of planets) {
      const { delta, dist } = offsetAt(jd, pl);
      if (delta < 1.0) {
        // Refine to the true minimum rather than reporting
        // wherever the sampling grid happened to land.
        let best = { jd, delta, dist };
        for (let k = -step; k <= step; k += step / 8) {
          const r = offsetAt(jd + k, pl);
          if (r.delta < best.delta) best = { jd: jd + k, delta: r.delta, dist: r.dist };
        }
        events.push({ id: pl.id, name: pl.name, jd: best.jd, dist: best.dist });
      }
    }
  }

  // Keep the single closest sample per opposition.
  const collapsed = [];
  for (const ev of events) {
    const last = collapsed[collapsed.length - 1];
    if (last && last.id === ev.id && Math.abs(last.jd - ev.jd) < step * 3) {
      if (ev.dist < last.dist) collapsed[collapsed.length - 1] = ev;
    } else {
      collapsed.push(ev);
    }
  }
  return collapsed.sort((x, y) => x.jd - y.jd);
}
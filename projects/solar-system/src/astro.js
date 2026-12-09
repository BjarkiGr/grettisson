// =========================================================
// Solar System — orbital mechanics.
//
// Pure maths with no DOM access, so Node can import it and
// unit-test it directly (see test/astro-smoke.mjs).
//
// Planet positions come from the JPL "Approximate Positions of
// the Major Planets" Keplerian elements. Those elements drift
// linearly in time and hold to a few arcminutes across
// 1800 AD - 2050 AD. That is far more accuracy than an on-screen
// orrery needs, but it means the planets really are where they
// were, and where they will be.
// =========================================================

/** Julian Date of the J2000.0 epoch (2000-01-01 12:00 TT). */
export const J2000 = 2451545.0;

/** Days in a Julian century — the unit the element rates use. */
export const DAYS_PER_CENTURY = 36525;

/** Kilometres in one astronomical unit (IAU value). */
export const AU_KM = 149597870.7;

/** Degrees to radians. */
export const DEG = Math.PI / 180;

/**
 * Terrestrial Time runs ahead of UT by the accumulated leap
 * seconds. The published elements are tabulated against TT, so
 * the offset is applied when a wall-clock Date is converted.
 */
export const TT_OFFSET_DAYS = 69.184 / 86400;

/** Wall-clock Date -> Julian Date (TT). */
export function dateToJD(date) {
  return date.getTime() / 86400000 + 2440587.5 + TT_OFFSET_DAYS;
}

/** Julian Date (TT) -> wall-clock Date. */
export function jdToDate(jd) {
  return new Date((jd - TT_OFFSET_DAYS - 2440587.5) * 86400000);
}

/** Julian centuries elapsed since J2000.0. */
export function centuriesSinceJ2000(jd) {
  return (jd - J2000) / DAYS_PER_CENTURY;
}

/**
 * Solve Kepler's equation  M = E - e*sin(E)  for the eccentric
 * anomaly E using Newton-Raphson. M is wrapped into [-pi, pi]
 * first so it converges in a handful of iterations even for
 * Mercury's e = 0.206.
 */
export function solveKepler(M, e) {
  const TWO_PI = Math.PI * 2;
  let m = M % TWO_PI;
  if (m > Math.PI) m -= TWO_PI;
  if (m < -Math.PI) m += TWO_PI;

  // Seed with M for low eccentricity; pi steers clear of the
  // flat region near E = pi that slows Newton down for high e.
  let E = e < 0.8 ? m : Math.PI;
  for (let i = 0; i < 40; i++) {
    const f = E - e * Math.sin(E) - m;
    const fp = 1 - e * Math.cos(E);
    const step = f / fp;
    E -= step;
    if (Math.abs(step) < 1e-13) break;
  }
  return E;
}

/**
 * Interpolate a body's Keplerian elements to a Julian Date.
 * Every element drifts linearly at its own per-century rate.
 */
export function elementsAt(jd, el) {
  const T = centuriesSinceJ2000(jd);
  return {
    a: el.a + el.aDot * T,
    e: el.e + el.eDot * T,
    inc: (el.inc + el.incDot * T) * DEG,
    // Mean longitude and longitude of perihelion stay unwrapped
    // so that the M = L - peri subtraction below stays safe.
    L: el.L + el.LDot * T,
    peri: el.peri + el.periDot * T,
    node: el.node + el.nodeDot * T
  };
}

/**
 * Heliocentric ecliptic position of a body, in AU.
 *
 * The xy-plane is the ecliptic, +z is ecliptic north and +x
 * points at the vernal equinox.
 */
export function heliocentric(jd, el) {
  const { a, e, inc, L, peri, node } = elementsAt(jd, el);

  const M = (L - peri) * DEG;      // mean anomaly
  const w = (peri - node) * DEG;   // argument of perihelion
  const nodeRad = node * DEG;

  const E = solveKepler(M, e);

  // Position in the orbital plane, perihelion along +x.
  const xo = a * (Math.cos(E) - e);
  const yo = a * Math.sqrt(1 - e * e) * Math.sin(E);

  // Rotate into the ecliptic: argument of perihelion, then
  // inclination about the node line, then the node itself.
  const cw = Math.cos(w), sw = Math.sin(w);
  const cn = Math.cos(nodeRad), sn = Math.sin(nodeRad);
  const ci = Math.cos(inc), si = Math.sin(inc);

  return {
    x: (cw * cn - sw * sn * ci) * xo + (-sw * cn - cw * sn * ci) * yo,
    y: (cw * sn + sw * cn * ci) * xo + (-sw * sn + cw * cn * ci) * yo,
    z: sw * si * xo + cw * si * yo
  };
}

/**
 * Sample a whole orbit as a polyline of heliocentric points.
 *
 * Stepping uniformly in eccentric anomaly spreads the points
 * evenly along the ellipse, which a uniform step in mean anomaly
 * would not — it would bunch them up near aphelion.
 */
export function orbitPath(jd, el, steps = 180) {
  const { a, e, inc, peri, node } = elementsAt(jd, el);
  const w = (peri - node) * DEG;
  const nodeRad = node * DEG;

  const cw = Math.cos(w), sw = Math.sin(w);
  const cn = Math.cos(nodeRad), sn = Math.sin(nodeRad);
  const ci = Math.cos(inc), si = Math.sin(inc);
  const b = a * Math.sqrt(1 - e * e);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const E = (i / steps) * Math.PI * 2;
    const xo = a * (Math.cos(E) - e);
    const yo = b * Math.sin(E);
    pts.push({
      x: (cw * cn - sw * sn * ci) * xo + (-sw * cn - cw * sn * ci) * yo,
      y: (cw * sn + sw * cn * ci) * xo + (-sw * sn + cw * cn * ci) * yo,
      z: sw * si * xo + cw * si * yo
    });
  }
  return pts;
}
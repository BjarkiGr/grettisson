// =========================================================
// Solar System — the scene.
//
// Turns a Julian Date plus the display settings into everything
// the renderer needs: where every body is, how big to draw it,
// where its moons are, and the orbit polylines to trace.
//
// Orbit paths are cached, because the ellipses barely move from
// frame to frame while recomputing ten of them 60 times a second
// would be pure waste.
// =========================================================

import { heliocentric, orbitPath } from './astro.js';
import { PLANETS, SUN } from './bodies.js';
import {
  bodyRadiusAU, scalePoint, moonPosition, ringRadii, equatorialBasis
} from './display.js';

/** How far the date may drift before cached orbits are rebuilt. */
const ORBIT_CACHE_TOLERANCE_DAYS = 5;

export class Scene {
  constructor(settings) {
    this.settings = settings;
    this.orbitCache = new Map();
    this.cachedCompression = null;
    this.cachedJd = null;
  }

  /**
   * Recompute the cached orbit polylines. Called when the
   * compression changes or the date has drifted far enough.
   */
  refreshOrbits(jd) {
    this.orbitCache.clear();
    for (const pl of PLANETS) {
      const helio = orbitPath(jd, pl.el, 200);
      this.orbitCache.set(pl.id, helio.map((p) => scalePoint(p, this.settings.compression)));
    }
    this.cachedCompression = this.settings.compression;
    this.cachedJd = jd;
  }

  /** Orbit polyline for a planet, in display units. */
  orbitOf(id) {
    return this.orbitCache.get(id) || [];
  }

  /**
   * Build the full scene for a Julian Date.
   *
   * Returns an array of drawables, Sun first, each carrying its
   * display position, radius and any moons or rings.
   */
  build(jd) {
    const s = this.settings;
    if (
      this.cachedCompression !== s.compression ||
      this.cachedJd === null ||
      Math.abs(jd - this.cachedJd) > ORBIT_CACHE_TOLERANCE_DAYS
    ) {
      this.refreshOrbits(jd);
    }

    const drawables = [];

    // The Sun sits at the origin of every coordinate system.
    drawables.push({
      id: 'sun',
      body: SUN,
      pos: { x: 0, y: 0, z: 0 },
      radius: bodyRadiusAU(SUN, s),
      isStar: true,
      moons: []
    });

    for (const pl of PLANETS) {
      const helio = heliocentric(jd, pl.el);
      const pos = scalePoint(helio, s.compression);

      const entry = {
        id: pl.id,
        body: pl,
        helio,
        pos,
        radius: bodyRadiusAU(pl, s),
        orbit: this.orbitCache.get(pl.id) || [],
        rings: pl.rings ? ringRadii(pl, s) : null,
        equator: equatorialBasis(pl.tilt || 0),
        moons: []
      };

      if (s.showMoons && pl.moons) {
        for (const m of pl.moons) {
          const mpos = moonPosition(pos, pl, m, jd, s);
          entry.moons.push({
            id: m.id,
            body: m,
            parent: pl.id,
            pos: mpos,
            radius: bodyRadiusAU({ radiusKm: m.radiusKm }, s),
            orbitRadius: Math.hypot(mpos.x - pos.x, mpos.y - pos.y, mpos.z - pos.z)
          });
        }
      }

      drawables.push(entry);
    }

    return { jd, drawables };
  }
}
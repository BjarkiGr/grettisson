// =========================================================
// Solar System — the renderer.
//
// Everything is drawn with the Canvas 2D API: no WebGL, no
// three.js, no assets. The 3D comes from src/camera.js doing the
// projection and this file depth-sorting what it draws.
//
// The starfield and the two asteroid belts are generated from a
// fixed seed, so they look identical on every load and every
// machine rather than reshuffling each time.
// =========================================================

import { cameraBasis, project, focalLength } from './camera.js';
import { bodyById } from './bodies.js';

/** Days in a year, for turning a semi-major axis into a period. */
const YEAR_DAYS = 365.25;

/**
 * Small, fast, deterministic PRNG. Seeded so the decorative
 * fields are reproducible instead of changing on every reload.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A starfield: unit vectors spread over the sphere. They are
 * treated as being at infinity, so only the camera's rotation
 * moves them — panning or zooming never shifts them.
 */
export function makeStars(count, seed = 1337) {
  const rnd = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    // Uniform on the sphere: cos(theta) uniform, phi uniform.
    const u = rnd() * 2 - 1;
    const phi = rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    stars.push({
      x: s * Math.cos(phi),
      y: s * Math.sin(phi),
      z: u,
      // A spread of magnitudes, weighted towards the faint.
      mag: 0.25 + Math.pow(rnd(), 2.6) * 0.75,
      // A few stars get a slight colour cast.
      tint: rnd()
    });
  }
  return stars;
}

/**
 * An asteroid or Kuiper belt: particles on low-inclination
 * circular orbits, each with its own mean motion from Kepler's
 * third law. Circular is a fine approximation for debris this
 * far from the action, and it keeps the per-frame cost down.
 */
export function makeBelt(count, innerAU, outerAU, inclinationDeg, seed = 4242) {
  const rnd = mulberry32(seed);
  const belt = [];
  for (let i = 0; i < count; i++) {
    const a = innerAU + (outerAU - innerAU) * Math.pow(rnd(), 0.8);
    const inc = (rnd() * 2 - 1) * inclinationDeg * (Math.PI / 180);
    belt.push({
      a,
      inc,
      phase: rnd() * Math.PI * 2,
      // Mean motion in radians per day: n = 2pi / P, P = a^1.5 yr.
      n: (2 * Math.PI) / (YEAR_DAYS * Math.pow(a, 1.5)),
      mag: 0.3 + rnd() * 0.7
    });
  }
  return belt;
}

/** Parse "#rrggbb" into [r, g, b]. */
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix a colour towards white (amt > 0) or black (amt < 0). */
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const t = amt > 0 ? 255 : 0;
  const k = Math.abs(amt);
  const mix = (c) => Math.round(c + (t - c) * k);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/** A colour with alpha, for glows and faded tracks. */
export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Project a direction at infinity — used for the starfield,
 * which has no position, only a bearing.
 */
function projectDirection(dir, basis, viewport, focal) {
  const vz = dir.x * basis.fwd.x + dir.y * basis.fwd.y + dir.z * basis.fwd.z;
  if (vz <= 1e-6) return null;
  const vx = dir.x * basis.right.x + dir.y * basis.right.y + dir.z * basis.right.z;
  const vy = dir.x * basis.up.x + dir.y * basis.up.y + dir.z * basis.up.z;
  const s = focal / vz;
  return { x: viewport.cx + vx * s, y: viewport.cy - vy * s };
}

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} opts counts for the decorative fields
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = makeStars(opts.starCount ?? 900);
    this.asteroids = makeBelt(opts.asteroidCount ?? 700, 2.1, 3.3, 9, 909);
    this.kuiper = makeBelt(opts.kuiperCount ?? 420, 30, 50, 13, 717);
    this.viewport = { width: 1, height: 1, cx: 0.5, cy: 0.5 };
    this.dpr = 1;
    this.resize();
  }

  /** Match the backing store to the CSS size and device pixel ratio. */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.viewport = { width: w, height: h, cx: w / 2, cy: h / 2 };
  }

  /** Deep space backdrop. Cheap: one fill, no gradients per frame. */
  drawBackdrop() {
    const ctx = this.ctx;
    const { width, height } = this.viewport;
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, width, height);
  }

  /** The fixed stars, projected as though infinitely far away. */
  drawStars(basis, focal, twinkle) {
    const ctx = this.ctx;
    const vp = this.viewport;

    for (const s of this.stars) {
      const p = projectDirection(s, basis, vp, focal);
      if (!p) continue;
      if (p.x < -4 || p.y < -4 || p.x > vp.width + 4 || p.y > vp.height + 4) continue;

      // A gentle twinkle, disabled entirely under reduced motion.
      const a = twinkle ? s.mag * (0.75 + 0.25 * Math.sin(s.tint * 40 + twinkle)) : s.mag;

      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = s.tint > 0.92 ? '#cfe4ff' : s.tint < 0.06 ? '#ffd9c0' : '#ffffff';
      const r = s.mag > 0.85 ? 1.5 : 1;
      ctx.fillRect(p.x, p.y, r, r);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * The ecliptic plane: concentric distance rings plus radial
   * spokes. It gives the eye something to read depth against,
   * which a bare starfield does not.
   */
  drawGrid(basis, vp, focal, settings) {
    const ctx = this.ctx;
    const rings = [0.4, 1, 2, 5, 10, 20, 30, 40];

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 204, 0.10)';

    for (const rAU of rings) {
      const r = Math.pow(rAU, settings.compression);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 96; i++) {
        const t = (i / 96) * Math.PI * 2;
        const p = project({ x: r * Math.cos(t), y: r * Math.sin(t), z: 0 }, basis, vp, focal);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Spokes every 30 degrees.
    ctx.strokeStyle = 'rgba(148, 163, 204, 0.06)';
    const outer = Math.pow(45, settings.compression);
    for (let deg = 0; deg < 360; deg += 30) {
      const t = (deg * Math.PI) / 180;
      const a = project({ x: 0, y: 0, z: 0 }, basis, vp, focal);
      const b = project({ x: outer * Math.cos(t), y: outer * Math.sin(t), z: 0 }, basis, vp, focal);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  /** Asteroid and Kuiper belts, drawn as faint dust. */
  drawBelts(jd, basis, vp, focal, settings) {
    const ctx = this.ctx;
    const days = jd - 2451545.0;

    const drawField = (belt, color, size) => {
      ctx.fillStyle = color;
      for (const p of belt) {
        const theta = p.phase + p.n * days;
        const ct = Math.cos(theta) * p.a;
        const st = Math.sin(theta) * p.a;
        const pos = { x: ct, y: st * Math.cos(p.inc), z: st * Math.sin(p.inc) };

        // Apply the same radial compression the planets use, so
        // the belts sit correctly relative to the orbits.
        const r = Math.hypot(pos.x, pos.y, pos.z);
        const k = Math.pow(r, settings.compression) / r;

        const pr = project(
          { x: pos.x * k, y: pos.y * k, z: pos.z * k },
          basis, vp, focal
        );
        if (!pr) continue;
        if (pr.x < 0 || pr.y < 0 || pr.x > vp.width || pr.y > vp.height) continue;
        ctx.globalAlpha = p.mag * 0.5;
        ctx.fillRect(pr.x, pr.y, size, size);
      }
      ctx.globalAlpha = 1;
    };

    if (settings.showBelts) {
      drawField(this.asteroids, '#8b8577', 1);
      drawField(this.kuiper, '#6d7a8c', 1);
    }
  }

  /** The orbit ellipses. The selected planet's orbit is brighter. */
  drawOrbits(scene, basis, vp, focal, settings, selectedId) {
    if (!settings.showOrbits) return;
    const ctx = this.ctx;

    for (const d of scene.drawables) {
      if (d.isStar || !d.orbit || d.orbit.length === 0) continue;
      const selected = d.id === selectedId;

      ctx.beginPath();
      let started = false;
      for (const pt of d.orbit) {
        const p = project(pt, basis, vp, focal);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }

      ctx.strokeStyle = selected
        ? rgba(d.body.color, 0.75)
        : rgba(d.body.color, 0.22);
      ctx.lineWidth = selected ? 1.6 : 1;
      ctx.stroke();
    }
  }

  /**
   * The Sun: a hot core with a wide corona. Drawn as a gradient
   * so it reads as a light source rather than a flat disc.
   */
  drawSun(p, radiusPx) {
    const ctx = this.ctx;
    const glow = Math.max(radiusPx * 4, 36);

    const corona = ctx.createRadialGradient(p.x, p.y, radiusPx * 0.4, p.x, p.y, glow);
    corona.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    corona.addColorStop(0.25, 'rgba(255, 176, 46, 0.18)');
    corona.addColorStop(1, 'rgba(255, 176, 46, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(p.x, p.y, glow, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(
      p.x - radiusPx * 0.2, p.y - radiusPx * 0.2, radiusPx * 0.1,
      p.x, p.y, radiusPx
    );
    core.addColorStop(0, '#fff6e0');
    core.addColorStop(0.6, '#ffd479');
    core.addColorStop(1, '#ff9d2e');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * A planet drawn as a lit sphere.
   *
   * The gradient centre is pushed towards the Sun's screen
   * position, which is what produces the crescent and gibbous
   * phases you see when a planet is not opposite the Sun.
   */
  drawBody(d, p, radiusPx, sunScreen, selected) {
    const ctx = this.ctx;
    const color = d.body.color;

    let dx = 0, dy = 0;
    if (sunScreen) {
      const vx = sunScreen.x - p.x;
      const vy = sunScreen.y - p.y;
      const len = Math.hypot(vx, vy);
      if (len > 1e-6) { dx = vx / len; dy = vy / len; }
    }

    const grad = ctx.createRadialGradient(
      p.x + dx * radiusPx * 0.45, p.y + dy * radiusPx * 0.45, radiusPx * 0.05,
      p.x, p.y, radiusPx * 1.08
    );
    grad.addColorStop(0, shade(color, 0.42));
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, shade(color, -0.72));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();

    if (selected) {
      ctx.strokeStyle = 'rgba(255, 176, 46, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radiusPx + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /**
   * Saturn's rings, drawn as a flat annulus in the planet's
   * equatorial plane. Sampling the plane and projecting it is
   * what makes the rings open up or turn edge-on as the camera
   * moves. `alpha` is lower for the half that passes behind the
   * planet, which is what sells the depth.
   */
  drawRings(d, basis, vp, focal, alpha) {
    if (!d.rings) return;
    const ctx = this.ctx;
    const eq = d.equator;
    const steps = 72;

    const ringPoint = (radius, t) => {
      const c = Math.cos(t) * radius;
      const s = Math.sin(t) * radius;
      return project({
        x: d.pos.x + eq.u.x * c + eq.v.x * s,
        y: d.pos.y + eq.u.y * c + eq.v.y * s,
        z: d.pos.z + eq.u.z * c + eq.v.z * s
      }, basis, vp, focal);
    };

    // Outer edge forwards, then the inner edge backwards. Filled
    // even-odd, so the middle stays open instead of becoming a
    // solid disc.
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = ringPoint(d.rings.outer, (i / steps) * Math.PI * 2);
      if (!p) return;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const p = ringPoint(d.rings.inner, (i / steps) * Math.PI * 2);
      if (p) ctx.lineTo(p.x, p.y);
    }

    ctx.fillStyle = rgba(d.rings.color, alpha);
    ctx.fill('evenodd');
  }

  /** Fading motion trails left behind the planets. */
  drawTrails(trails, basis, vp, focal) {
    const ctx = this.ctx;
    for (const [id, pts] of trails) {
      if (pts.length < 2) continue;
      const body = bodyById(id);
      if (!body) continue;

      ctx.beginPath();
      let started = false;
      for (const pt of pts) {
        const p = project(pt, basis, vp, focal);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = rgba(body.color, 0.4);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  /**
   * Name tags. Planets are always labelled; moons only when
   * their parent is selected, otherwise the labels collide.
   */
  drawLabels(items, selectedId, vp) {
    const ctx = this.ctx;
    ctx.font = '11px "Chakra Petch", "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    for (const it of items) {
      const isMoon = it.kind === 'moon';
      if (isMoon && it.parent.id !== selectedId) continue;

      const rPx = Math.max(isMoon ? 2 : 3, it.d.radius * it.p.scale);
      const label = it.d.body.name;
      const selected = it.d.id === selectedId;

      ctx.fillStyle = selected
        ? 'rgba(255, 176, 46, 0.95)'
        : isMoon ? 'rgba(154, 160, 180, 0.75)' : 'rgba(233, 231, 222, 0.85)';

      // Dark halo so labels stay readable over the starfield.
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillText(label, it.p.x + rPx + 6, it.p.y);
      ctx.restore();
    }
  }

  /**
   * Render one frame.
   *
   * @param {object} state scene, camera, settings, selection and
   *        the trail history, plus `now` for the star twinkle
   *        phase (pass 0 to freeze it under reduced motion).
   * @returns the projected items, so the caller can hit-test
   *          clicks without projecting everything twice.
   */
  draw(state) {
    const { scene, camera, settings, selectedId, trails, now } = state;
    const ctx = this.ctx;
    const vp = this.viewport;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackdrop();

    const basis = cameraBasis(camera);
    const focal = focalLength(vp, camera.fov);

    if (settings.showStars) this.drawStars(basis, focal, now);
    if (settings.showGrid) this.drawGrid(basis, vp, focal, settings);
    this.drawBelts(scene.jd, basis, vp, focal, settings);
    this.drawOrbits(scene, basis, vp, focal, settings, selectedId);
    this.drawTrails(trails, basis, vp, focal);

    // The Sun's screen position drives every planet's shading.
    const sun = scene.drawables[0];
    const sunScreen = project(sun.pos, basis, vp, focal);

    // Collect everything with a depth, then paint far to near.
    const items = [];
    for (const d of scene.drawables) {
      const p = project(d.pos, basis, vp, focal);
      if (!p) continue;
      items.push({ kind: 'body', d, p });
      for (const m of d.moons) {
        const mp = project(m.pos, basis, vp, focal);
        if (mp) items.push({ kind: 'moon', d: m, p: mp, parent: d });
      }
    }
    items.sort((a, b) => b.p.depth - a.p.depth);

    for (const it of items) {
      const minPx = it.kind === 'moon' ? 1.2 : 2;
      const rPx = Math.max(minPx, it.d.radius * it.p.scale);

      if (it.kind === 'body' && it.d.isStar) {
        this.drawSun(it.p, rPx);
      } else if (it.kind === 'body') {
        // Rings first, so the planet occludes the far side.
        if (it.d.rings) this.drawRings(it.d, basis, vp, focal, 0.4);
        this.drawBody(it.d, it.p, rPx, sunScreen, it.d.id === selectedId);
      } else {
        this.drawBody(it.d, it.p, rPx, sunScreen, false);
      }
    }

    if (settings.showLabels) this.drawLabels(items, selectedId, vp);

    return items;
  }

  /**
   * Which body, if any, is under a screen point? Nearest wins on
   * a tie, and a generous tolerance keeps small distant planets
   * clickable.
   */
  pick(items, x, y, tolerance = 10) {
    let best = null;
    for (const it of items) {
      const rPx = Math.max(it.kind === 'moon' ? 4 : 7, it.d.radius * it.p.scale);
      const dist = Math.hypot(it.p.x - x, it.p.y - y);
      if (dist <= rPx + tolerance) {
        if (!best || it.p.depth < best.p.depth) best = it;
      }
    }
    return best;
  }
}
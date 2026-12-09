// =========================================================
// Solar System — camera and projection.
//
// Pure maths again: hand it a camera state and a point in space
// and it returns screen coordinates plus depth. No canvas is
// involved, so the projection can be unit-tested in Node.
//
// World space IS ecliptic space: +x points at the vernal
// equinox and +z is ecliptic north, which doubles as "up".
// Distances are in AU unless the caller already applied the
// display scale.
// =========================================================

/** Pitch limits, so the camera can never flip over the pole. */
export const MIN_PITCH = -Math.PI / 2 + 0.02;
export const MAX_PITCH = Math.PI / 2 - 0.02;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function norm(v) {
  const l = Math.hypot(v.x, v.y, v.z);
  return l < 1e-12 ? { x: 0, y: 0, z: 0 } : { x: v.x / l, y: v.y / l, z: v.z / l };
}

/** Create a camera state orbiting a target point. */
export function makeCamera(opts = {}) {
  return {
    yaw: opts.yaw ?? 0.9,
    pitch: opts.pitch ?? 0.55,
    distance: opts.distance ?? 40,
    minDistance: opts.minDistance ?? 0.02,
    maxDistance: opts.maxDistance ?? 600,
    fov: ((opts.fov ?? 50) * Math.PI) / 180,
    target: {
      x: opts.target ? opts.target.x : 0,
      y: opts.target ? opts.target.y : 0,
      z: opts.target ? opts.target.z : 0
    }
  };
}

/** Swing the camera around its target. */
export function orbitCamera(cam, dYaw, dPitch) {
  cam.yaw += dYaw;
  cam.pitch = clamp(cam.pitch + dPitch, MIN_PITCH, MAX_PITCH);
}

/** Zoom in or out, keeping the distance inside the sane range. */
export function zoomCamera(cam, factor) {
  cam.distance = clamp(cam.distance * factor, cam.minDistance, cam.maxDistance);
}

/**
 * Camera basis: the eye position plus the three orthogonal axes
 * the projection is built from.
 */
export function cameraBasis(cam) {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);

  const eye = {
    x: cam.target.x + cp * cy * cam.distance,
    y: cam.target.y + cp * sy * cam.distance,
    z: cam.target.z + sp * cam.distance
  };

  const fwd = norm(sub(cam.target, eye));

  // Right is perpendicular to both the view direction and the
  // ecliptic pole. Looking straight down the pole collapses that
  // cross product, so fall back to a stable axis.
  let right = cross(fwd, { x: 0, y: 0, z: 1 });
  if (Math.hypot(right.x, right.y, right.z) < 1e-9) {
    right = { x: -Math.sin(cam.yaw), y: Math.cos(cam.yaw), z: 0 };
  }
  right = norm(right);

  return { eye, right, up: norm(cross(right, fwd)), fwd };
}

/** Focal length in pixels for a given vertical field of view. */
export function focalLength(viewport, fov) {
  return viewport.cy / Math.tan(fov / 2);
}

/**
 * Project a world point to screen space.
 *
 * Returns null when the point sits behind the camera, so callers
 * can simply skip it. `scale` is pixels-per-world-unit at that
 * depth, which is what body radii are multiplied by.
 */
export function project(point, basis, viewport, focal) {
  const dx = point.x - basis.eye.x;
  const dy = point.y - basis.eye.y;
  const dz = point.z - basis.eye.z;

  const depth = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
  if (depth <= 1e-6) return null;

  const vx = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
  const vy = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;
  const s = focal / depth;

  return { x: viewport.cx + vx * s, y: viewport.cy - vy * s, depth, scale: s };
}

/**
 * Screen radius for a body: its world radius scaled by depth,
 * floored so distant planets stay visible and clickable.
 */
export function screenRadius(worldRadius, projected, minPx) {
  return Math.max(minPx, worldRadius * projected.scale);
}
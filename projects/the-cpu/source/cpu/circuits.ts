import * as THREE from 'three';
import { COLORS, DIE } from '../theme';
import { dieMetrics, getActiveCoreCount, type CoreCount, type RegionSpec } from './layout';

/** Deterministic PRNG so circuit detail is identical every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Segment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  y: number;
}

function pushSeg(out: Segment[], x1: number, z1: number, x2: number, z2: number, y: number): void {
  out.push({ x1, z1, x2, z2, y });
}

/** Manhattan maze of fine traces inside a rectangular region. */
function fillRegionGrid(
  out: Segment[],
  region: RegionSpec,
  y: number,
  rnd: () => number,
  density: number
): void {
  const inset = 0.12;
  const x0 = region.x - region.w / 2 + inset;
  const x1 = region.x + region.w / 2 - inset;
  const z0 = region.z - region.d / 2 + inset;
  const z1 = region.z + region.d / 2 - inset;
  const step = density;

  for (let x = x0; x <= x1; x += step) {
    const jitter = (rnd() - 0.5) * step * 0.15;
    let z = z0;
    while (z < z1) {
      const run = step * (1.5 + rnd() * 4);
      const zEnd = Math.min(z1, z + run);
      if (rnd() > 0.18) pushSeg(out, x + jitter, z, x + jitter, zEnd, y);
      // occasional horizontal spur
      if (rnd() > 0.72) {
        const hx = Math.min(x1, Math.max(x0, x + (rnd() > 0.5 ? step : -step)));
        pushSeg(out, x + jitter, zEnd, hx, zEnd, y);
      }
      z = zEnd + step * (0.2 + rnd() * 0.6);
    }
  }

  for (let z = z0; z <= z1; z += step * 1.15) {
    const jitter = (rnd() - 0.5) * step * 0.12;
    let x = x0;
    while (x < x1) {
      const run = step * (1.2 + rnd() * 3.5);
      const xEnd = Math.min(x1, x + run);
      if (rnd() > 0.35) pushSeg(out, x, z + jitter, xEnd, z + jitter, y);
      x = xEnd + step * (0.25 + rnd() * 0.5);
    }
  }
}

/** Global interconnect ring + spokes between architectural regions. */
function addInterconnect(out: Segment[], regions: RegionSpec[], y: number, rnd: () => number): void {
  const cores = regions.filter((r) => r.kind === 'core');
  const fabric = regions.find((r) => r.id === 'fabric');
  if (!fabric) return;

  for (const core of cores) {
    // multi-lane bus from each core toward fabric
    const lanes = 5;
    for (let i = 0; i < lanes; i++) {
      const t = (i / (lanes - 1) - 0.5) * 0.55;
      const sx = core.x + t * 0.4;
      const sz = core.z + t * 0.4;
      const mx = (sx + fabric.x) * 0.5 + (rnd() - 0.5) * 0.08;
      const mz = (sz + fabric.z) * 0.5 + (rnd() - 0.5) * 0.08;
      pushSeg(out, sx, sz, mx, sz, y);
      pushSeg(out, mx, sz, mx, mz, y);
      pushSeg(out, mx, mz, fabric.x + t * 0.25, fabric.z + t * 0.25, y);
    }
  }

  // outer ring along the die margin (caller passes die half-extent via fabric region scale)
  const halfX = Math.max(...regions.map((r) => Math.abs(r.x) + r.w / 2)) + DIE.margin * 0.2;
  const half = halfX - DIE.margin * 0.15;
  const ringY = y;
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    // rounded-rect ring via squircle-ish lerp
    const r = half;
    const squircle = (a: number) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = 0.92;
      return {
        x: Math.sign(c) * Math.pow(Math.abs(c), k) * r,
        z: Math.sign(s) * Math.pow(Math.abs(s), k) * r
      };
    };
    const p0 = squircle(a0);
    const p1 = squircle(a1);
    pushSeg(out, p0.x, p0.z, p1.x, p1.z, ringY);
  }

  // parallel fine rings
  for (const scale of [0.94, 0.88, 0.82]) {
    const r = half * scale;
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 1) / steps) * Math.PI * 2;
      const p0 = { x: Math.cos(a0) * r, z: Math.sin(a0) * r };
      const p1 = { x: Math.cos(a1) * r, z: Math.sin(a1) * r };
      if (rnd() > 0.08) pushSeg(out, p0.x, p0.z, p1.x, p1.z, ringY);
    }
  }
}

export interface CircuitSystem {
  group: THREE.Group;
  setBrightness: (value: number) => void;
  setPulsePhase: (t: number) => void;
  dispose: () => void;
}

export interface CircuitOptions {
  coreCount?: CoreCount;
  /** 0–1 density multiplier (mobile LOD). */
  densityScale?: number;
}

/**
 * Thousands of fine bright-white circuit pathways as line segments.
 * Geometry is procedural; brightness is animated during the intro / idle.
 */
export function createCircuits(regions: RegionSpec[], options: CircuitOptions = {}): CircuitSystem {
  const coreCount = options.coreCount ?? getActiveCoreCount();
  const metrics = dieMetrics(coreCount);
  const lod =
    (options.densityScale ?? 1) *
    (coreCount <= 4 ? 1 : coreCount <= 8 ? 0.72 : coreCount <= 16 ? 0.48 : 0.32);
  const rnd = mulberry32(0xc0ffee);
  const segs: Segment[] = [];
  const baseY = DIE.substrateHeight + 0.002;

  for (const region of regions) {
    const y = DIE.substrateHeight + region.height + 0.003;
    const density = (region.kind === 'core' ? 0.085 : region.kind === 'cache' ? 0.07 : 0.1) / lod;
    fillRegionGrid(segs, region, y, rnd, density);
  }

  addInterconnect(segs, regions, baseY + 0.01, rnd);

  // substrate micro-routing between tiles
  const subRnd = mulberry32(0x51c0);
  const microCount = Math.round(900 * lod);
  for (let i = 0; i < microCount; i++) {
    const x = (subRnd() - 0.5) * (metrics.width - DIE.margin);
    const z = (subRnd() - 0.5) * (metrics.depth - DIE.margin);
    const len = 0.15 + subRnd() * 0.55;
    if (subRnd() > 0.5) {
      pushSeg(segs, x, z, x + len * (subRnd() > 0.5 ? 1 : -1), z, baseY);
    } else {
      pushSeg(segs, x, z, x, z + len * (subRnd() > 0.5 ? 1 : -1), baseY);
    }
  }

  const positions = new Float32Array(segs.length * 6);
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const o = i * 6;
    positions[o] = s.x1;
    positions[o + 1] = s.y;
    positions[o + 2] = s.z1;
    positions[o + 3] = s.x2;
    positions[o + 4] = s.y;
    positions[o + 5] = s.z2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.LineBasicMaterial({
    color: COLORS.circuit,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'circuits';
  lines.renderOrder = 2;

  // sparse signal "pulses" — short bright segments that travel in idle
  const pulseCount = 48;
  const pulsePositions = new Float32Array(pulseCount * 6);
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePositions, 3));
  const pulseMat = new THREE.LineBasicMaterial({
    color: COLORS.dataPulse,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pulses = new THREE.LineSegments(pulseGeo, pulseMat);
  pulses.name = 'pulses';
  pulses.renderOrder = 3;

  const pulseSeeds = Array.from({ length: pulseCount }, (_, i) => {
    const s = segs[Math.floor((i / pulseCount) * segs.length) % segs.length];
    return { ...s, speed: 0.35 + (i % 7) * 0.07, phase: i * 0.37 };
  });

  const group = new THREE.Group();
  group.add(lines, pulses);

  return {
    group,
    setBrightness(value: number) {
      material.opacity = THREE.MathUtils.clamp(value, 0, 0.85);
    },
    setPulsePhase(t: number) {
      const arr = pulseGeo.attributes.position.array as Float32Array;
      const live = THREE.MathUtils.clamp(material.opacity * 1.2, 0, 1);
      pulseMat.opacity = live * 0.55;
      for (let i = 0; i < pulseCount; i++) {
        const p = pulseSeeds[i];
        const u = (t * p.speed + p.phase) % 1;
        const x = THREE.MathUtils.lerp(p.x1, p.x2, u);
        const z = THREE.MathUtils.lerp(p.z1, p.z2, u);
        const dx = p.x2 - p.x1;
        const dz = p.z2 - p.z1;
        const len = Math.hypot(dx, dz) || 1;
        const px = (dx / len) * 0.12;
        const pz = (dz / len) * 0.12;
        const o = i * 6;
        arr[o] = x - px;
        arr[o + 1] = p.y + 0.002;
        arr[o + 2] = z - pz;
        arr[o + 3] = x + px;
        arr[o + 4] = p.y + 0.002;
        arr[o + 5] = z + pz;
      }
      pulseGeo.attributes.position.needsUpdate = true;
      // alternate a few control-colored pulses
      pulseMat.color.setHex(Math.floor(t * 0.15) % 2 === 0 ? COLORS.dataPulse : COLORS.controlPulse);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
    }
  };
}

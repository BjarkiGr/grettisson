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
  kind: 'power' | 'data' | 'control' | 'clock';
}

function pushSeg(
  out: Segment[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
  kind: Segment['kind'] = 'power'
): void {
  out.push({ x1, z1, x2, z2, y, kind });
}

/** Manhattan maze of fine traces inside a rectangular region. */
function fillRegionGrid(
  out: Segment[],
  region: RegionSpec,
  y: number,
  rnd: () => number,
  density: number
): void {
  const inset = 0.1;
  const x0 = region.x - region.w / 2 + inset;
  const x1 = region.x + region.w / 2 - inset;
  const z0 = region.z - region.d / 2 + inset;
  const z1 = region.z + region.d / 2 - inset;
  const step = density;

  for (let x = x0; x <= x1; x += step) {
    const jitter = (rnd() - 0.5) * step * 0.12;
    let z = z0;
    while (z < z1) {
      const run = step * (1.2 + rnd() * 3.5);
      const zEnd = Math.min(z1, z + run);
      if (rnd() > 0.12) pushSeg(out, x + jitter, z, x + jitter, zEnd, y, rnd() > 0.7 ? 'clock' : 'power');
      if (rnd() > 0.65) {
        const hx = Math.min(x1, Math.max(x0, x + (rnd() > 0.5 ? step : -step)));
        pushSeg(out, x + jitter, zEnd, hx, zEnd, y, 'data');
      }
      z = zEnd + step * (0.15 + rnd() * 0.45);
    }
  }

  for (let z = z0; z <= z1; z += step * 1.05) {
    const jitter = (rnd() - 0.5) * step * 0.1;
    let x = x0;
    while (x < x1) {
      const run = step * (1.0 + rnd() * 3.0);
      const xEnd = Math.min(x1, x + run);
      if (rnd() > 0.28) pushSeg(out, x, z + jitter, xEnd, z + jitter, y, rnd() > 0.8 ? 'control' : 'power');
      x = xEnd + step * (0.2 + rnd() * 0.4);
    }
  }
}

/** Global interconnect: multi-lane buses, L3 ring, memory/IO spines. */
function addInterconnect(out: Segment[], regions: RegionSpec[], y: number, rnd: () => number): void {
  const cores = regions.filter((r) => r.kind === 'core');
  const fabric = regions.find((r) => r.id === 'fabric');
  const l3 = regions.filter((r) => r.kind === 'cache');
  if (!fabric) return;

  for (const core of cores) {
    const lanes = 7;
    for (let i = 0; i < lanes; i++) {
      const t = (i / (lanes - 1) - 0.5) * 0.7;
      const sx = core.x + t * Math.min(0.55, core.w * 0.22);
      const sz = core.z + t * Math.min(0.55, core.d * 0.22);
      const mx = (sx + fabric.x) * 0.5 + (rnd() - 0.5) * 0.06;
      const mz = (sz + fabric.z) * 0.5 + (rnd() - 0.5) * 0.06;
      const kind: Segment['kind'] = i % 3 === 0 ? 'control' : i % 3 === 1 ? 'data' : 'power';
      pushSeg(out, sx, sz, mx, sz, y, kind);
      pushSeg(out, mx, sz, mx, mz, y, kind);
      pushSeg(out, mx, mz, fabric.x + t * 0.3, fabric.z + t * 0.3, y, kind);
    }
  }

  // L3 ring corridors — parallel tracks
  for (const slice of l3) {
    const tracks = 4;
    for (let i = 0; i < tracks; i++) {
      const o = (i / (tracks - 1) - 0.5) * Math.min(slice.w, slice.d) * 0.35;
      if (slice.w >= slice.d) {
        pushSeg(out, slice.x - slice.w * 0.45, slice.z + o, slice.x + slice.w * 0.45, slice.z + o, y, i % 2 ? 'data' : 'power');
      } else {
        pushSeg(out, slice.x + o, slice.z - slice.d * 0.45, slice.x + o, slice.z + slice.d * 0.45, y, i % 2 ? 'data' : 'power');
      }
    }
  }

  // Outer power ring
  const halfX = Math.max(...regions.map((r) => Math.abs(r.x) + r.w / 2)) + DIE.margin * 0.15;
  const half = halfX - DIE.margin * 0.1;
  const steps = 64;
  for (const scale of [1, 0.96, 0.92, 0.88]) {
    const r = half * scale;
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 1) / steps) * Math.PI * 2;
      const squircle = (a: number) => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = 0.88;
        return {
          x: Math.sign(c) * Math.pow(Math.abs(c), k) * r,
          z: Math.sign(s) * Math.pow(Math.abs(s), k) * r
        };
      };
      const p0 = squircle(a0);
      const p1 = squircle(a1);
      if (rnd() > 0.05) pushSeg(out, p0.x, p0.z, p1.x, p1.z, y, scale > 0.95 ? 'power' : 'clock');
    }
  }

  // Memory / IO spines
  for (const id of ['mem-n', 'mem-s', 'io-w', 'io-e']) {
    const r = regions.find((x) => x.id === id);
    if (!r) continue;
    const lanes = 5;
    for (let i = 0; i < lanes; i++) {
      const t = (i / (lanes - 1) - 0.5) * 0.5;
      pushSeg(out, r.x + t * 0.3, r.z + t * 0.3, fabric.x + t * 0.2, fabric.z + t * 0.2, y, i % 2 ? 'data' : 'control');
    }
  }
}

export interface CircuitSystem {
  group: THREE.Group;
  setBrightness: (value: number) => void;
  setPulsePhase: (t: number) => void;
  setFloorplanHeight: (floorplan: boolean) => void;
  dispose: () => void;
}

export interface CircuitOptions {
  coreCount?: CoreCount;
  densityScale?: number;
  floorplan?: boolean;
}

/**
 * Fine bright-white / silver circuit pathways as line segments.
 * Geometry is procedural; brightness is animated during the intro / idle.
 */
export function createCircuits(regions: RegionSpec[], options: CircuitOptions = {}): CircuitSystem {
  const coreCount = options.coreCount ?? getActiveCoreCount();
  const metrics = dieMetrics(coreCount);
  const lod =
    (options.densityScale ?? 1) *
    (coreCount <= 4 ? 1.15 : coreCount <= 8 ? 0.95 : coreCount <= 16 ? 0.78 : 0.45);
  const rnd = mulberry32(0xc0ffee);
  const segs: Segment[] = [];
  const cineBaseY = DIE.substrateHeight + 0.002;
  const floorBaseY = DIE.floorplanSubstrate + DIE.floorplanTile + 0.004;

  for (const region of regions) {
    const y = cineBaseY + region.height + 0.001;
    const density = (region.kind === 'core' ? 0.07 : region.kind === 'cache' ? 0.055 : 0.08) / lod;
    fillRegionGrid(segs, region, y, rnd, density);
  }

  addInterconnect(segs, regions, cineBaseY + 0.012, rnd);

  const subRnd = mulberry32(0x51c0);
  const microCount = Math.round(1400 * lod);
  for (let i = 0; i < microCount; i++) {
    const x = (subRnd() - 0.5) * (metrics.width - DIE.margin);
    const z = (subRnd() - 0.5) * (metrics.depth - DIE.margin);
    const len = 0.12 + subRnd() * 0.5;
    const kind: Segment['kind'] = subRnd() > 0.7 ? 'clock' : 'power';
    if (subRnd() > 0.5) {
      pushSeg(segs, x, z, x + len * (subRnd() > 0.5 ? 1 : -1), z, cineBaseY, kind);
    } else {
      pushSeg(segs, x, z, x, z + len * (subRnd() > 0.5 ? 1 : -1), cineBaseY, kind);
    }
  }

  const positions = new Float32Array(segs.length * 6);
  const colors = new Float32Array(segs.length * 6);
  const colPower = new THREE.Color(COLORS.circuit);
  const colData = new THREE.Color(COLORS.dataPulse).multiplyScalar(0.45);
  const colControl = new THREE.Color(COLORS.controlPulse).multiplyScalar(0.4);
  const colClock = new THREE.Color(0xb8bec8);

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const o = i * 6;
    positions[o] = s.x1;
    positions[o + 1] = s.y;
    positions[o + 2] = s.z1;
    positions[o + 3] = s.x2;
    positions[o + 4] = s.y;
    positions[o + 5] = s.z2;
    const c =
      s.kind === 'data' ? colData :
      s.kind === 'control' ? colControl :
      s.kind === 'clock' ? colClock :
      colPower;
    for (let k = 0; k < 2; k++) {
      colors[o + k * 3] = c.r;
      colors[o + k * 3 + 1] = c.g;
      colors[o + k * 3 + 2] = c.b;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'circuits';
  lines.renderOrder = 2;

  const pulseCount = 64;
  const pulsePositions = new Float32Array(pulseCount * 6);
  const pulseColors = new Float32Array(pulseCount * 6);
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePositions, 3));
  pulseGeo.setAttribute('color', new THREE.BufferAttribute(pulseColors, 3));
  const pulseMat = new THREE.LineBasicMaterial({
    vertexColors: true,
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

  const cineYs = segs.map((s) => s.y);
  let floorplan = options.floorplan ?? true;

  function rewriteHeights(useFloor: boolean): void {
    const arr = geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < segs.length; i++) {
      const y = useFloor ? floorBaseY + (cineYs[i] - cineBaseY) * 0.15 : cineYs[i];
      arr[i * 6 + 1] = y;
      arr[i * 6 + 4] = y;
      segs[i].y = y;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  rewriteHeights(floorplan);

  return {
    group,
    setBrightness(value: number) {
      material.opacity = THREE.MathUtils.clamp(value, 0, 0.9);
    },
    setPulsePhase(t: number) {
      const arr = pulseGeo.attributes.position.array as Float32Array;
      const carr = pulseGeo.attributes.color.array as Float32Array;
      const live = THREE.MathUtils.clamp(material.opacity * 1.2, 0, 1);
      pulseMat.opacity = live * 0.6;
      for (let i = 0; i < pulseCount; i++) {
        const p = pulseSeeds[i];
        const u = (t * p.speed + p.phase) % 1;
        const x = THREE.MathUtils.lerp(p.x1, p.x2, u);
        const z = THREE.MathUtils.lerp(p.z1, p.z2, u);
        const dx = p.x2 - p.x1;
        const dz = p.z2 - p.z1;
        const len = Math.hypot(dx, dz) || 1;
        const px = (dx / len) * 0.14;
        const pz = (dz / len) * 0.14;
        const o = i * 6;
        arr[o] = x - px;
        arr[o + 1] = p.y + 0.002;
        arr[o + 2] = z - pz;
        arr[o + 3] = x + px;
        arr[o + 4] = p.y + 0.002;
        arr[o + 5] = z + pz;
        const c = i % 3 === 0 ? colControl : i % 3 === 1 ? colData : colPower;
        for (let k = 0; k < 2; k++) {
          carr[o + k * 3] = c.r;
          carr[o + k * 3 + 1] = c.g;
          carr[o + k * 3 + 2] = c.b;
        }
      }
      pulseGeo.attributes.position.needsUpdate = true;
      pulseGeo.attributes.color.needsUpdate = true;
    },
    setFloorplanHeight(useFloor: boolean) {
      floorplan = useFloor;
      rewriteHeights(useFloor);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
    }
  };
}

import * as THREE from 'three';
import { buildRegions } from '../cpu/layout';
import type { CpuArchitecture } from '../arch/types';
import type { SimSignal } from '../sim';
import { COLORS, DIE } from '../theme';

const MAX_PULSES = 96;

export interface SignalViz {
  group: THREE.Group;
  update: (signals: SimSignal[]) => void;
  setFloorplanHeight: (floorplan: boolean) => void;
  dispose: () => void;
}

function nodeWorldPos(arch: CpuArchitecture, nodeId: string, floorplan: boolean): THREE.Vector3 | null {
  const node = arch.nodes.get(nodeId);
  if (!node) return null;
  const region = buildRegions().find((r) => r.id === node.regionId);
  if (!region) return null;
  const base = floorplan ? DIE.floorplanSubstrate + DIE.floorplanTile : DIE.substrateHeight + region.height;
  const y = base + (floorplan ? 0.06 : Math.max(node.local.h, 0.04) + 0.03);
  if (node.role === 'core') return new THREE.Vector3(region.x, y, region.z);
  return new THREE.Vector3(region.x + node.local.x, y, region.z + node.local.z);
}

function linkPolyline(arch: CpuArchitecture, linkId: string, floorplan: boolean): THREE.Vector3[] | null {
  const link = arch.links.find((l) => l.id === linkId);
  if (!link) return null;
  const a = nodeWorldPos(arch, link.from, floorplan);
  const b = nodeWorldPos(arch, link.to, floorplan);
  if (!a || !b) return null;
  const elbow = new THREE.Vector3(b.x, a.y, a.z);
  return [a, elbow, b];
}

function pointOnPolyline(points: THREE.Vector3[], t: number, out: THREE.Vector3): void {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  let total = 0;
  const segLens: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const len = points[i].distanceTo(points[i + 1]);
    segLens.push(len);
    total += len;
  }
  if (total < 1e-6) {
    out.copy(points[0]);
    return;
  }
  let dist = clamped * total;
  for (let i = 0; i < segLens.length; i++) {
    if (dist <= segLens[i] || i === segLens.length - 1) {
      const u = segLens[i] < 1e-6 ? 0 : dist / segLens[i];
      out.lerpVectors(points[i], points[i + 1], THREE.MathUtils.clamp(u, 0, 1));
      return;
    }
    dist -= segLens[i];
  }
  out.copy(points[points.length - 1]);
}

function kindColor(kind: SimSignal['kind']): THREE.Color {
  switch (kind) {
    case 'data':
      return new THREE.Color(COLORS.dataPulse);
    case 'control':
      return new THREE.Color(COLORS.controlPulse);
    case 'coherency':
      return new THREE.Color(COLORS.coherencyPulse);
    default:
      return new THREE.Color(COLORS.circuit);
  }
}

/**
 * Typed electrical pulses traveling along architecture links.
 * Driven only by SimSnapshot.signals — no invented traffic.
 */
export function createSignalViz(arch: CpuArchitecture): SignalViz {
  const group = new THREE.Group();
  group.name = 'signal-pulses';

  let floorplan = true;
  const positions = new Float32Array(MAX_PULSES * 6);
  const colors = new Float32Array(MAX_PULSES * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setDrawRange(0, 0);

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.renderOrder = 8;
  group.add(lines);

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const polyCache = new Map<string, THREE.Vector3[] | null>();

  function poly(linkId: string): THREE.Vector3[] | null {
    const key = `${linkId}:${floorplan ? 'f' : 'c'}`;
    if (!polyCache.has(key)) polyCache.set(key, linkPolyline(arch, linkId, floorplan));
    return polyCache.get(key) ?? null;
  }

  return {
    group,
    update(signals: SimSignal[]) {
      const n = Math.min(signals.length, MAX_PULSES);
      for (let i = 0; i < n; i++) {
        const s = signals[i];
        const points = poly(s.linkId);
        const o = i * 6;
        if (!points) {
          positions[o] = positions[o + 3] = 0;
          positions[o + 1] = positions[o + 4] = -10;
          positions[o + 2] = positions[o + 5] = 0;
          continue;
        }
        const headT = s.t;
        const tailT = Math.max(0, s.t - 0.12);
        pointOnPolyline(points, tailT, tmp);
        pointOnPolyline(points, headT, tmp2);
        positions[o] = tmp.x;
        positions[o + 1] = tmp.y;
        positions[o + 2] = tmp.z;
        positions[o + 3] = tmp2.x;
        positions[o + 4] = tmp2.y;
        positions[o + 5] = tmp2.z;

        const c = kindColor(s.kind);
        const fade = 1 - s.t * 0.35;
        for (let k = 0; k < 2; k++) {
          const co = o + k * 3;
          colors[co] = c.r * fade;
          colors[co + 1] = c.g * fade;
          colors[co + 2] = c.b * fade;
        }
      }
      geo.setDrawRange(0, n * 2);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      mat.opacity = n > 0 ? 0.95 : 0;
    },
    setFloorplanHeight(useFloor: boolean) {
      floorplan = useFloor;
      polyCache.clear();
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    }
  };
}

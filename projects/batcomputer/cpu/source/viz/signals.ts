import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildRegions } from '../cpu/layout';
import type { CpuArchitecture } from '../arch/types';
import type { SimSignal } from '../sim';
import { COLORS, DIE, type ViewStyle } from '../theme';

const MAX_PULSES = 96;
const MAX_TAGS = 12;

export interface SignalViz {
  group: THREE.Group;
  update: (signals: SimSignal[], focusCore?: number | null) => void;
  setFloorplanHeight: (floorplan: boolean) => void;
  setViewStyle: (style: ViewStyle) => void;
  setZoom: (zoom: number) => void;
  render: (scene: THREE.Scene, camera: THREE.Camera) => void;
  setSize: (w: number, h: number) => void;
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
export function createSignalViz(arch: CpuArchitecture, container?: HTMLElement): SignalViz {
  const group = new THREE.Group();
  group.name = 'signal-pulses';

  let floorplan = true;
  let viewStyle: ViewStyle = 'floorplan';
  let zoom = 1;
  let lastSignals: SimSignal[] = [];
  let lastFocus: number | null = null;

  const tagRenderer = container ? new CSS2DRenderer() : null;
  if (tagRenderer && container) {
    tagRenderer.setSize(window.innerWidth, window.innerHeight);
    tagRenderer.domElement.className = 'fp-pulse-layer';
    tagRenderer.domElement.style.position = 'absolute';
    tagRenderer.domElement.style.inset = '0';
    tagRenderer.domElement.style.pointerEvents = 'none';
    tagRenderer.domElement.style.zIndex = '1';
    container.appendChild(tagRenderer.domElement);
  }
  const tagPool: CSS2DObject[] = [];
  for (let i = 0; i < MAX_TAGS; i++) {
    const el = document.createElement('div');
    el.className = 'fp-pulse-tag';
    const obj = new CSS2DObject(el);
    obj.visible = false;
    group.add(obj);
    tagPool.push(obj);
  }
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
    update(signals: SimSignal[], focusCore: number | null = null) {
      lastSignals = signals;
      lastFocus = focusCore;
      const n = Math.min(signals.length, MAX_PULSES);
      const tagCandidates: Array<{ s: SimSignal; x: number; y: number; z: number }> = [];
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

        if (s.payload && s.t > 0.12 && s.t < 0.82) {
          tagCandidates.push({ s, x: tmp2.x, y: tmp2.y + 0.08, z: tmp2.z });
        }
      }
      geo.setDrawRange(0, n * 2);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      mat.opacity = n > 0 ? 0.95 : 0;

      tagCandidates.sort((a, b) => {
        const af = focusCore !== null && a.s.coreId === focusCore ? 0 : 1;
        const bf = focusCore !== null && b.s.coreId === focusCore ? 0 : 1;
        if (af !== bf) return af - bf;
        return b.s.t - a.s.t;
      });
      const tagBudget = zoom < 1.25 ? 0 : MAX_TAGS;
      for (let i = 0; i < MAX_TAGS; i++) {
        const tag = tagPool[i];
        const hit = i < tagBudget ? tagCandidates[i] : undefined;
        if (!hit || viewStyle !== 'floorplan') {
          tag.visible = false;
          continue;
        }
        tag.visible = true;
        tag.position.set(hit.x, hit.y, hit.z);
        tag.element.textContent = hit.s.payload;
        tag.element.classList.toggle('control', hit.s.kind === 'control');
        tag.element.classList.toggle('coherency', hit.s.kind === 'coherency');
      }
    },
    setFloorplanHeight(useFloor: boolean) {
      floorplan = useFloor;
      polyCache.clear();
    },
    setZoom(z: number) {
      zoom = z;
      this.update(lastSignals, lastFocus);
    },
    setViewStyle(style: ViewStyle) {
      viewStyle = style;
      if (tagRenderer) tagRenderer.domElement.style.display = style === 'floorplan' ? 'block' : 'none';
      if (style !== 'floorplan') {
        for (const tag of tagPool) tag.visible = false;
      }
    },
    render(scene: THREE.Scene, camera: THREE.Camera) {
      if (!tagRenderer || viewStyle !== 'floorplan') return;
      tagRenderer.render(scene, camera);
    },
    setSize(w: number, h: number) {
      tagRenderer?.setSize(w, h);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tagRenderer?.domElement.remove();
    }
  };
}

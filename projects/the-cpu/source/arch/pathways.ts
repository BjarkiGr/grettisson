import * as THREE from 'three';
import { COLORS, DIE } from '../theme';
import type { CpuArchitecture } from './types';
import { buildRegions } from '../cpu/layout';

export interface PathwaySystem {
  group: THREE.Group;
  setHighlight: (linkIds: string[] | null) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

function nodeWorldPos(arch: CpuArchitecture, nodeId: string): THREE.Vector3 | null {
  const node = arch.nodes.get(nodeId);
  if (!node) return null;
  const region = buildRegions().find((r) => r.id === node.regionId);
  if (!region) return null;
  const y = DIE.substrateHeight + region.height + node.local.h + 0.02;
  // Core-level node sits at region center; children use local offsets
  if (node.role === 'core' || !node.parentId) {
    if (node.role === 'core') {
      return new THREE.Vector3(region.x, y, region.z);
    }
    // region-level uncore nodes
    return new THREE.Vector3(region.x + node.local.x, y, region.z + node.local.z);
  }
  return new THREE.Vector3(region.x + node.local.x, y, region.z + node.local.z);
}

function kindColor(kind: string): number {
  switch (kind) {
    case 'data': return COLORS.dataPulse;
    case 'control': return COLORS.controlPulse;
    case 'coherency': return 0xc5c9d2;
    default: return COLORS.circuit;
  }
}

/**
 * Structured interconnect ribbons derived from the architecture graph.
 * Distinct from decorative circuit fill — these edges are sim-addressable.
 */
export function createPathways(arch: CpuArchitecture): PathwaySystem {
  const group = new THREE.Group();
  group.name = 'pathways';

  const basePositions: number[] = [];
  const baseColors: number[] = [];
  const linkIndex = new Map<string, { start: number; count: number }>();

  const tmpA = new THREE.Vector3();

  for (const link of arch.links) {
    const a = nodeWorldPos(arch, link.from);
    const b = nodeWorldPos(arch, link.to);
    if (!a || !b) continue;

    // Axis-aligned elbow for a chip-like route
    tmpA.set(b.x, a.y, a.z);
    const points = [a, tmpA.clone(), b];
    const start = basePositions.length / 3;
    const color = new THREE.Color(kindColor(link.kind));

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      basePositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      baseColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    linkIndex.set(link.id, { start, count: (points.length - 1) * 2 });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(basePositions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(baseColors, 3));

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.renderOrder = 5;
  group.add(lines);

  // Highlight overlay (same topology, brighter)
  const hiGeo = geo.clone();
  const hiMat = new THREE.LineBasicMaterial({
    color: COLORS.circuit,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const hiLines = new THREE.LineSegments(hiGeo, hiMat);
  hiLines.renderOrder = 6;
  group.add(hiLines);

  // Draw range helper: hide all then show selected link segments
  const totalVerts = basePositions.length / 3;

  return {
    group,
    setHighlight(linkIds: string[] | null) {
      if (!linkIds || linkIds.length === 0) {
        hiMat.opacity = 0;
        mat.opacity = 0.22;
        return;
      }
      mat.opacity = 0.1;
      hiMat.opacity = 0.85;

      // Rebuild highlight geometry from selected links only
      const pos: number[] = [];
      for (const id of linkIds) {
        const info = linkIndex.get(id);
        if (!info) continue;
        for (let i = 0; i < info.count; i++) {
          const vi = (info.start + i) * 3;
          pos.push(basePositions[vi], basePositions[vi + 1], basePositions[vi + 2]);
        }
      }
      hiGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      hiGeo.computeBoundingSphere();
      void totalVerts;
    },
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      hiGeo.dispose();
      hiMat.dispose();
    }
  };
}

/** Links incident to a node (either endpoint). */
export function linksForNode(arch: CpuArchitecture, nodeId: string): string[] {
  return arch.links
    .filter((l) => l.from === nodeId || l.to === nodeId)
    .map((l) => l.id);
}

/** Links between any of the given nodes. */
export function linksAmong(arch: CpuArchitecture, nodeIds: string[]): string[] {
  const set = new Set(nodeIds);
  return arch.links
    .filter((l) => set.has(l.from) && set.has(l.to))
    .map((l) => l.id);
}

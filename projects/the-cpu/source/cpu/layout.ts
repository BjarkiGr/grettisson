import { DIE } from '../theme';

export type RegionKind = 'core' | 'cache' | 'uncore' | 'io' | 'fabric';

export interface RegionSpec {
  id: string;
  label: string;
  kind: RegionKind;
  /** Center x,z on the die plane (y is height). */
  x: number;
  z: number;
  w: number;
  d: number;
  height: number;
  raised: boolean;
}

export type CoreCount = 4 | 8 | 16 | 32;

export const CORE_COUNT_OPTIONS: CoreCount[] = [4, 8, 16, 32];

let activeCoreCount: CoreCount = 4;

export function getActiveCoreCount(): CoreCount {
  return activeCoreCount;
}

export function setActiveCoreCount(n: CoreCount): void {
  activeCoreCount = n;
}

export function parseCoreCount(raw: string | null | undefined): CoreCount {
  const n = Number(raw);
  if (n === 8 || n === 16 || n === 32) return n;
  return 4;
}

/** Grid side length for a square core array (2, ≈2.8→3, 4). */
function gridSide(coreCount: CoreCount): number {
  return Math.ceil(Math.sqrt(coreCount));
}

export function dieMetrics(coreCount: CoreCount = 4): {
  width: number;
  depth: number;
  coreSize: number;
  coreGap: number;
  cols: number;
  rows: number;
} {
  const cols = gridSide(coreCount);
  const rows = Math.ceil(coreCount / cols);
  // Keep die roughly similar footprint; shrink cores as count grows
  const coreSize =
    coreCount <= 4 ? DIE.coreSize :
    coreCount <= 8 ? 2.15 :
    coreCount <= 16 ? 1.45 :
    1.05;
  const coreGap =
    coreCount <= 4 ? DIE.coreGap :
    coreCount <= 8 ? 0.2 :
    coreCount <= 16 ? 0.14 :
    0.1;
  const clusterW = cols * coreSize + (cols - 1) * coreGap;
  const clusterD = rows * coreSize + (rows - 1) * coreGap;
  const pad = 2.4;
  return {
    width: Math.max(DIE.width, clusterW + pad),
    depth: Math.max(DIE.depth, clusterD + pad),
    coreSize,
    coreGap,
    cols,
    rows
  };
}

/** Architectural footprint: N cores + L3 ring + uncore/IO tiles. */
export function buildRegions(coreCount: CoreCount = activeCoreCount): RegionSpec[] {
  const m = dieMetrics(coreCount);
  const halfW = m.width / 2;
  const halfD = m.depth / 2;
  const pitchX = m.coreSize + m.coreGap;
  const pitchZ = m.coreSize + m.coreGap;
  const originX = -((m.cols - 1) * pitchX) / 2;
  const originZ = -((m.rows - 1) * pitchZ) / 2;

  const cores: RegionSpec[] = [];
  for (let i = 0; i < coreCount; i++) {
    const col = i % m.cols;
    const row = Math.floor(i / m.cols);
    cores.push({
      id: `core-${i}`,
      label: `Core ${i}`,
      kind: 'core',
      x: originX + col * pitchX,
      z: originZ + row * pitchZ,
      w: m.coreSize,
      d: m.coreSize,
      height: DIE.tileHeight,
      raised: true
    });
  }

  const clusterW = m.cols * m.coreSize + (m.cols - 1) * m.coreGap;
  const clusterD = m.rows * m.coreSize + (m.rows - 1) * m.coreGap;
  const cacheBand = Math.max(0.45, Math.min(0.72, m.coreSize * 0.28));
  const caches: RegionSpec[] = [
    { id: 'l3-n', label: 'L3 Cache', kind: 'cache', x: 0, z: -clusterD / 2 - cacheBand / 2 - 0.05, w: clusterW * 0.92, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-s', label: 'L3 Cache', kind: 'cache', x: 0, z: clusterD / 2 + cacheBand / 2 + 0.05, w: clusterW * 0.92, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-w', label: 'L3 Cache', kind: 'cache', x: -clusterW / 2 - cacheBand / 2 - 0.05, z: 0, w: cacheBand, d: clusterD * 0.85, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-e', label: 'L3 Cache', kind: 'cache', x: clusterW / 2 + cacheBand / 2 + 0.05, z: 0, w: cacheBand, d: clusterD * 0.85, height: DIE.tileHeight * 0.55, raised: true }
  ];

  const edgeZ = halfD - DIE.margin / 2 - 0.15;
  const edgeX = halfW - DIE.margin / 2 - 0.15;
  const strip = Math.max(0.55, Math.min(0.85, m.width * 0.08));
  const uncore: RegionSpec[] = [
    { id: 'mem-n', label: 'Memory Controller', kind: 'uncore', x: 0, z: -edgeZ, w: Math.min(4.2, m.width * 0.42), d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'mem-s', label: 'Memory Controller', kind: 'uncore', x: 0, z: edgeZ, w: Math.min(4.2, m.width * 0.42), d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'io-w', label: 'I/O Complex', kind: 'io', x: -edgeX, z: 0, w: strip, d: Math.min(3.6, m.depth * 0.36), height: DIE.tileHeight * 0.65, raised: true },
    { id: 'io-e', label: 'I/O Complex', kind: 'io', x: edgeX, z: 0, w: strip, d: Math.min(3.6, m.depth * 0.36), height: DIE.tileHeight * 0.65, raised: true },
    { id: 'fabric', label: 'On-die Fabric', kind: 'fabric', x: 0, z: 0, w: Math.max(0.7, m.coreGap * 2.2), d: Math.max(0.7, m.coreGap * 2.2), height: DIE.tileHeight * 0.4, raised: true }
  ];

  return [...cores, ...caches, ...uncore];
}

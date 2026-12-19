import { DIE } from '../theme';

export type RegionKind = 'core' | 'cache' | 'uncore' | 'io' | 'fabric';

export interface RegionSpec {
  id: string;
  label: string;
  shortLabel: string;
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

/** Default die density for the architectural floorplan. */
export const DEFAULT_CORE_COUNT: CoreCount = 16;

let activeCoreCount: CoreCount = DEFAULT_CORE_COUNT;

export function getActiveCoreCount(): CoreCount {
  return activeCoreCount;
}

export function setActiveCoreCount(n: CoreCount): void {
  activeCoreCount = n;
}

export function parseCoreCount(raw: string | null | undefined): CoreCount {
  const n = Number(raw);
  if (n === 4 || n === 8 || n === 32) return n;
  if (n === 16) return 16;
  return DEFAULT_CORE_COUNT;
}

/** Grid side length for a square core array (2, ≈2.8→3, 4). */
function gridSide(coreCount: CoreCount): number {
  return Math.ceil(Math.sqrt(coreCount));
}

/**
 * Floorplan-first metrics: cores stay large enough for labeled per-core units
 * through 16 cores (4×4). 32 shrinks to grid-scale tiles.
 */
export function dieMetrics(coreCount: CoreCount = activeCoreCount): {
  width: number;
  depth: number;
  coreSize: number;
  coreGap: number;
  cols: number;
  rows: number;
  /** Per-core pipeline blocks are present in the arch model. */
  detail: boolean;
} {
  const cols = gridSide(coreCount);
  const rows = Math.ceil(coreCount / cols);
  // Keep cores readable for the orthographic floorplan at 16.
  const coreSize =
    coreCount <= 4 ? 3.55 :
    coreCount <= 8 ? 2.85 :
    coreCount <= 16 ? 2.45 :
    1.35;
  const coreGap =
    coreCount <= 4 ? 0.42 :
    coreCount <= 8 ? 0.32 :
    coreCount <= 16 ? 0.28 :
    0.14;
  const detail = coreSize >= 1.8;
  const clusterW = cols * coreSize + (cols - 1) * coreGap;
  const clusterD = rows * coreSize + (rows - 1) * coreGap;
  const cacheBand = Math.max(0.55, Math.min(0.85, coreSize * 0.28));
  const edgeStrip = Math.max(0.65, Math.min(0.95, (clusterW + cacheBand * 2) * 0.07));
  const pad = cacheBand * 2 + edgeStrip * 2 + 0.55;
  return {
    width: Math.max(DIE.width, clusterW + pad),
    depth: Math.max(DIE.depth, clusterD + pad),
    coreSize,
    coreGap,
    cols,
    rows,
    detail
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
      shortLabel: `Core ${i}`,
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
  const cacheBand = Math.max(0.55, Math.min(0.85, m.coreSize * 0.28));
  const caches: RegionSpec[] = [
    { id: 'l3-n', label: 'L3 Cache North', shortLabel: 'L3 North', kind: 'cache', x: 0, z: -clusterD / 2 - cacheBand / 2 - 0.06, w: clusterW * 0.94, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-s', label: 'L3 Cache South', shortLabel: 'L3 South', kind: 'cache', x: 0, z: clusterD / 2 + cacheBand / 2 + 0.06, w: clusterW * 0.94, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-w', label: 'L3 Cache West', shortLabel: 'L3 West', kind: 'cache', x: -clusterW / 2 - cacheBand / 2 - 0.06, z: 0, w: cacheBand, d: clusterD * 0.88, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-e', label: 'L3 Cache East', shortLabel: 'L3 East', kind: 'cache', x: clusterW / 2 + cacheBand / 2 + 0.06, z: 0, w: cacheBand, d: clusterD * 0.88, height: DIE.tileHeight * 0.55, raised: true }
  ];

  const edgeZ = halfD - DIE.margin / 2 - 0.12;
  const edgeX = halfW - DIE.margin / 2 - 0.12;
  const strip = Math.max(0.65, Math.min(0.95, m.width * 0.075));
  const uncore: RegionSpec[] = [
    { id: 'mem-n', label: 'Memory Controller North', shortLabel: 'DRAM North', kind: 'uncore', x: 0, z: -edgeZ, w: Math.min(5.2, m.width * 0.48), d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'mem-s', label: 'Memory Controller South', shortLabel: 'DRAM South', kind: 'uncore', x: 0, z: edgeZ, w: Math.min(5.2, m.width * 0.48), d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'io-w', label: 'I/O Complex West', shortLabel: 'I/O West', kind: 'io', x: -edgeX, z: 0, w: strip, d: Math.min(4.2, m.depth * 0.38), height: DIE.tileHeight * 0.65, raised: true },
    { id: 'io-e', label: 'I/O Complex East', shortLabel: 'I/O East', kind: 'io', x: edgeX, z: 0, w: strip, d: Math.min(4.2, m.depth * 0.38), height: DIE.tileHeight * 0.65, raised: true },
    { id: 'fabric', label: 'On-die Fabric', shortLabel: 'Fabric', kind: 'fabric', x: 0, z: 0, w: Math.max(0.85, m.coreGap * 2.8), d: Math.max(0.85, m.coreGap * 2.8), height: DIE.tileHeight * 0.4, raised: true }
  ];

  return [...cores, ...caches, ...uncore];
}

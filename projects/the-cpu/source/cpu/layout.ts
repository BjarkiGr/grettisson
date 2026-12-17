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

/** Architectural footprint: 4 cores + L3 ring + uncore/IO tiles. */
export function buildRegions(): RegionSpec[] {
  const half = DIE.width / 2;
  const core = DIE.coreSize;
  const gap = DIE.coreGap;
  const pitch = core + gap;
  const offset = pitch / 2;

  const cores: RegionSpec[] = [
    { id: 'core-0', label: 'Core 0', kind: 'core', x: -offset, z: -offset, w: core, d: core, height: DIE.tileHeight, raised: true },
    { id: 'core-1', label: 'Core 1', kind: 'core', x: offset, z: -offset, w: core, d: core, height: DIE.tileHeight, raised: true },
    { id: 'core-2', label: 'Core 2', kind: 'core', x: -offset, z: offset, w: core, d: core, height: DIE.tileHeight, raised: true },
    { id: 'core-3', label: 'Core 3', kind: 'core', x: offset, z: offset, w: core, d: core, height: DIE.tileHeight, raised: true }
  ];

  const inner = pitch;
  const cacheBand = 0.72;
  const caches: RegionSpec[] = [
    { id: 'l3-n', label: 'L3 Cache', kind: 'cache', x: 0, z: -inner / 2 - cacheBand / 2 + 0.08, w: inner - 0.2, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-s', label: 'L3 Cache', kind: 'cache', x: 0, z: inner / 2 + cacheBand / 2 - 0.08, w: inner - 0.2, d: cacheBand, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-w', label: 'L3 Cache', kind: 'cache', x: -inner / 2 - cacheBand / 2 + 0.08, z: 0, w: cacheBand, d: inner - 0.35, height: DIE.tileHeight * 0.55, raised: true },
    { id: 'l3-e', label: 'L3 Cache', kind: 'cache', x: inner / 2 + cacheBand / 2 - 0.08, z: 0, w: cacheBand, d: inner - 0.35, height: DIE.tileHeight * 0.55, raised: true }
  ];

  const edge = half - DIE.margin / 2 - 0.15;
  const strip = 0.85;
  const uncore: RegionSpec[] = [
    { id: 'mem-n', label: 'Memory Controller', kind: 'uncore', x: 0, z: -edge, w: 4.2, d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'mem-s', label: 'Memory Controller', kind: 'uncore', x: 0, z: edge, w: 4.2, d: strip, height: DIE.tileHeight * 0.7, raised: true },
    { id: 'io-w', label: 'I/O Complex', kind: 'io', x: -edge, z: 0, w: strip, d: 3.6, height: DIE.tileHeight * 0.65, raised: true },
    { id: 'io-e', label: 'I/O Complex', kind: 'io', x: edge, z: 0, w: strip, d: 3.6, height: DIE.tileHeight * 0.65, raised: true },
    { id: 'fabric', label: 'On-die Fabric', kind: 'fabric', x: 0, z: 0, w: 1.15, d: 1.15, height: DIE.tileHeight * 0.4, raised: true }
  ];

  return [...cores, ...caches, ...uncore];
}

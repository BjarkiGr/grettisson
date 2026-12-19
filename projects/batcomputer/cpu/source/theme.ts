/** Visual identity — Apple Silicon × semiconductor floorplan × blueprint. */
export const COLORS = {
  background: 0x08090b,
  silicon: 0x17191d,
  raised: 0x22252a,
  metal: 0x2a2e35,
  edge: 0x3a3f48,
  /** Thin white/silver traces */
  circuit: 0xdde1e6,
  /** Data pulses */
  dataPulse: 0xa8d8ff,
  /** Control pulses */
  controlPulse: 0xffb020,
  coherencyPulse: 0xc5c9d2,
  ambientFill: 0x1a1c22,
  /** Component-type floorplan fills */
  fillCore: 0x1c1f24,
  fillCache: 0x1a222c,
  fillExec: 0x22262e,
  fillFrontend: 0x1e2228,
  fillMemory: 0x1b2420,
  fillIo: 0x241e1c,
  fillFabric: 0x1a1d22,
  fillUncore: 0x1a1d22
} as const;

export const DIE = {
  width: 10.2,
  depth: 10.2,
  substrateHeight: 0.22,
  /** Floorplan uses a near-flat slab; cinematic keeps the taller substrate. */
  floorplanSubstrate: 0.04,
  tileHeight: 0.14,
  floorplanTile: 0.03,
  margin: 0.45,
  coreSize: 3.35,
  coreGap: 0.28
} as const;

/** Presentation mode: orthographic floorplan (default) or cinematic 3D. */
export type ViewStyle = 'floorplan' | 'cinematic';

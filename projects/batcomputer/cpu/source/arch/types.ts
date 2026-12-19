/** Shared architecture vocabulary — sim and render both consume these. */

export type SignalKind = 'data' | 'control' | 'coherency' | 'clock';

export type ComponentRole =
  | 'frontend'
  | 'decode'
  | 'rename'
  | 'rob'
  | 'alu'
  | 'agu'
  | 'fpu'
  | 'l1i'
  | 'l1d'
  | 'tlb'
  | 'scheduler'
  | 'branch'
  | 'slice'
  | 'controller'
  | 'fabric'
  | 'io'
  | 'core';

export interface ArchNode {
  id: string;
  label: string;
  role: ComponentRole;
  /** Parent region id (core-0, l3-n, fabric, …). */
  regionId: string;
  /** Optional parent component (e.g. alu-0 under core-0). */
  parentId?: string;
  description: string;
  /** Local offset inside the parent region, in die units. */
  local: { x: number; z: number; w: number; d: number; h: number };
}

export interface ArchLink {
  id: string;
  from: string;
  to: string;
  kind: SignalKind;
  /** Logical hop latency hint for later sim (cycles). */
  latency: number;
  bidirectional?: boolean;
  label?: string;
}

export interface ArchCore {
  id: string;
  index: number;
  label: string;
  regionId: string;
  componentIds: string[];
}

export interface CpuArchitecture {
  cores: ArchCore[];
  nodes: Map<string, ArchNode>;
  links: ArchLink[];
  /** Adjacency: nodeId → outgoing link ids */
  outgoing: Map<string, string[]>;
  /** Region id → node ids living in that region */
  byRegion: Map<string, string[]>;
}

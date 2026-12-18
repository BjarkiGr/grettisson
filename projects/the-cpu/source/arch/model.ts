import { buildRegions, dieMetrics, getActiveCoreCount, type CoreCount } from '../cpu/layout';
import type { ArchCore, ArchLink, ArchNode, CpuArchitecture } from './types';

/** Per-core OoO pipeline blocks — relative offsets inside a unit-core tile (scale later). */
const CORE_BLOCKS: Array<{
  key: string;
  label: string;
  shortLabel: string;
  role: ArchNode['role'];
  description: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}> = [
  { key: 'l1i', label: 'L1 Instruction', shortLabel: 'L1 Inst', role: 'l1i', description: 'L1 instruction cache — feeds the frontend.', x: -0.95, z: -1.05, w: 1.15, d: 0.85, h: 0.07 },
  { key: 'frontend', label: 'Frontend', shortLabel: 'Frontend', role: 'frontend', description: 'Fetch and branch prediction.', x: -0.95, z: -0.15, w: 1.15, d: 0.7, h: 0.07 },
  { key: 'decode', label: 'Decode', shortLabel: 'Decode', role: 'decode', description: 'Instruction decode / micro-op generation.', x: -0.95, z: 0.7, w: 1.15, d: 0.7, h: 0.07 },
  { key: 'rename', label: 'Rename', shortLabel: 'Rename', role: 'rename', description: 'Register renaming and dependency tracking.', x: 0.15, z: -1.05, w: 0.95, d: 0.7, h: 0.07 },
  { key: 'scheduler', label: 'Scheduler', shortLabel: 'Scheduler', role: 'scheduler', description: 'Out-of-order issue queues.', x: 0.15, z: -0.25, w: 0.95, d: 0.7, h: 0.07 },
  { key: 'rob', label: 'Reorder Buffer', shortLabel: 'ROB', role: 'rob', description: 'Reorder buffer — in-order commit.', x: 0.15, z: 0.6, w: 0.95, d: 0.85, h: 0.07 },
  { key: 'alu', label: 'Integer ALUs', shortLabel: 'ALU', role: 'alu', description: 'Integer execution ports.', x: 1.15, z: -0.95, w: 0.95, d: 0.85, h: 0.07 },
  { key: 'agu', label: 'Address Generation', shortLabel: 'AGU', role: 'agu', description: 'Address generation for loads and stores.', x: 1.15, z: 0.0, w: 0.95, d: 0.7, h: 0.07 },
  { key: 'fpu', label: 'FPU / SIMD', shortLabel: 'FPU', role: 'fpu', description: 'Floating-point and vector execution.', x: 1.15, z: 0.85, w: 0.95, d: 0.7, h: 0.07 },
  { key: 'l1d', label: 'L1 Data', shortLabel: 'L1 Data', role: 'l1d', description: 'L1 data cache.', x: -0.15, z: 1.15, w: 1.4, d: 0.55, h: 0.07 },
  { key: 'tlb', label: 'TLBs', shortLabel: 'TLB', role: 'tlb', description: 'Instruction and data translation lookaside buffers.', x: 1.15, z: 1.2, w: 0.95, d: 0.45, h: 0.06 },
  { key: 'branch', label: 'Branch Unit', shortLabel: 'Branch', role: 'branch', description: 'Branch resolution and mispredict recovery.', x: -1.05, z: 1.2, w: 0.7, d: 0.45, h: 0.06 }
];

function link(
  id: string,
  from: string,
  to: string,
  kind: ArchLink['kind'],
  latency: number,
  extras: Partial<ArchLink> = {}
): ArchLink {
  return { id, from, to, kind, latency, ...extras };
}

/**
 * Build a coherent N-core architecture model (4 / 8 / 16 / 32).
 * Pure data — no Three.js. Simulation and rendering both import this.
 */
export function buildArchitecture(coreCount: CoreCount = getActiveCoreCount()): CpuArchitecture {
  const regions = buildRegions(coreCount);
  const metrics = dieMetrics(coreCount);
  const scale = metrics.coreSize / 3.35;
  const detail = metrics.detail;
  const nodes = new Map<string, ArchNode>();
  const links: ArchLink[] = [];
  const cores: ArchCore[] = [];
  const byRegion = new Map<string, string[]>();

  const pushNode = (node: ArchNode) => {
    nodes.set(node.id, node);
    const list = byRegion.get(node.regionId) ?? [];
    list.push(node.id);
    byRegion.set(node.regionId, list);
  };

  for (const region of regions) {
    if (region.kind === 'core') continue;
    const role =
      region.kind === 'cache' ? 'slice' :
      region.kind === 'fabric' ? 'fabric' :
      region.kind === 'io' ? 'io' :
      'controller';
    pushNode({
      id: region.id,
      label: region.label,
      role,
      regionId: region.id,
      description:
        region.kind === 'cache' ? 'Shared L3 cache slice on the ring interconnect.' :
        region.kind === 'fabric' ? 'On-die mesh/ring fabric hub — coherence and cross-core traffic.' :
        region.kind === 'io' ? 'I/O and peripheral complex.' :
        'DRAM memory controller.',
      local: { x: 0, z: 0, w: region.w * 0.92, d: region.d * 0.92, h: region.height * 0.5 }
    });
  }

  for (let i = 0; i < coreCount; i++) {
    const regionId = `core-${i}`;
    const region = regions.find((r) => r.id === regionId);
    if (!region) continue;

    const coreNodeId = regionId;
    pushNode({
      id: coreNodeId,
      label: `Core ${i}`,
      role: 'core',
      regionId,
      description: 'Out-of-order core with private L1 caches and shared L3 via the fabric.',
      local: { x: 0, z: 0, w: region.w, d: region.d, h: region.height }
    });

    const componentIds: string[] = [coreNodeId];
    if (detail) {
      for (const block of CORE_BLOCKS) {
        const id = `${regionId}-${block.key}`;
        pushNode({
          id,
          label: block.label,
          role: block.role,
          regionId,
          parentId: coreNodeId,
          description: block.description,
          local: {
            x: block.x * scale,
            z: block.z * scale,
            w: block.w * scale,
            d: block.d * scale,
            h: block.h
          }
        });
        componentIds.push(id);
      }
    }

    cores.push({
      id: coreNodeId,
      index: i,
      label: `Core ${i}`,
      regionId,
      componentIds
    });

    const p = (key: string) => `${regionId}-${key}`;
    if (detail) {
      links.push(
        link(`${regionId}-fetch`, p('l1i'), p('frontend'), 'data', 1),
        link(`${regionId}-fe-dec`, p('frontend'), p('decode'), 'data', 1),
        link(`${regionId}-dec-ren`, p('decode'), p('rename'), 'data', 1),
        link(`${regionId}-ren-sch`, p('rename'), p('scheduler'), 'data', 1),
        link(`${regionId}-sch-rob`, p('scheduler'), p('rob'), 'control', 1),
        link(`${regionId}-sch-alu`, p('scheduler'), p('alu'), 'data', 1),
        link(`${regionId}-sch-agu`, p('scheduler'), p('agu'), 'data', 1),
        link(`${regionId}-sch-fpu`, p('scheduler'), p('fpu'), 'data', 1),
        link(`${regionId}-agu-l1d`, p('agu'), p('l1d'), 'data', 1),
        link(`${regionId}-alu-rob`, p('alu'), p('rob'), 'data', 1),
        link(`${regionId}-fpu-rob`, p('fpu'), p('rob'), 'data', 1),
        link(`${regionId}-l1d-rob`, p('l1d'), p('rob'), 'data', 2),
        link(`${regionId}-fe-br`, p('frontend'), p('branch'), 'control', 1),
        link(`${regionId}-br-fe`, p('branch'), p('frontend'), 'control', 1, { bidirectional: false }),
        link(`${regionId}-tlb-l1i`, p('tlb'), p('l1i'), 'control', 1),
        link(`${regionId}-tlb-l1d`, p('tlb'), p('l1d'), 'control', 1)
      );
    }

    const col = i % metrics.cols;
    const row = Math.floor(i / metrics.cols);
    const l3Neighbors = [
      row < metrics.rows / 2 ? 'l3-n' : 'l3-s',
      col < metrics.cols / 2 ? 'l3-w' : 'l3-e'
    ];
    for (const l3 of l3Neighbors) {
      const from = detail ? p('l1d') : regionId;
      const fromI = detail ? p('l1i') : regionId;
      links.push(
        link(`${regionId}-${l3}-d`, from, l3, 'data', 8, { bidirectional: true, label: 'L2/L3 fill' }),
        link(`${regionId}-${l3}-i`, fromI, l3, 'data', 8, { bidirectional: true, label: 'I-cache fill' })
      );
    }
    links.push(
      link(`${regionId}-fabric-coh`, regionId, 'fabric', 'coherency', 6, { bidirectional: true, label: 'Coherence' })
    );
  }

  const ring = ['l3-n', 'l3-e', 'l3-s', 'l3-w'];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    links.push(link(`ring-${a}-${b}`, a, b, 'coherency', 2, { bidirectional: true, label: 'L3 ring' }));
    links.push(link(`ring-fab-${a}`, 'fabric', a, 'data', 2, { bidirectional: true }));
  }

  links.push(
    link('mem-n-l3', 'l3-n', 'mem-n', 'data', 12, { bidirectional: true, label: 'DRAM N' }),
    link('mem-s-l3', 'l3-s', 'mem-s', 'data', 12, { bidirectional: true, label: 'DRAM S' }),
    link('io-w-fab', 'fabric', 'io-w', 'data', 10, { bidirectional: true }),
    link('io-e-fab', 'fabric', 'io-e', 'data', 10, { bidirectional: true }),
    link('mem-n-fab', 'fabric', 'mem-n', 'control', 4, { bidirectional: true }),
    link('mem-s-fab', 'fabric', 'mem-s', 'control', 4, { bidirectional: true })
  );

  const outgoing = new Map<string, string[]>();
  for (const l of links) {
    const fromList = outgoing.get(l.from) ?? [];
    fromList.push(l.id);
    outgoing.set(l.from, fromList);
    if (l.bidirectional) {
      const toList = outgoing.get(l.to) ?? [];
      toList.push(l.id);
      outgoing.set(l.to, toList);
    }
  }

  return { cores, nodes, links, outgoing, byRegion };
}

export function getNode(arch: CpuArchitecture, id: string): ArchNode | undefined {
  return arch.nodes.get(id);
}

export function neighbors(arch: CpuArchitecture, nodeId: string): string[] {
  const ids = new Set<string>();
  for (const linkId of arch.outgoing.get(nodeId) ?? []) {
    const l = arch.links.find((x) => x.id === linkId);
    if (!l) continue;
    ids.add(l.from === nodeId ? l.to : l.from);
  }
  return [...ids];
}

/** Shortest path by hop count (unweighted) — used later for signal highlighting. */
export function shortestPath(arch: CpuArchitecture, from: string, to: string): string[] | null {
  if (from === to) return [from];
  const prev = new Map<string, string | null>();
  const q: string[] = [from];
  prev.set(from, null);
  while (q.length) {
    const cur = q.shift()!;
    for (const n of neighbors(arch, cur)) {
      if (prev.has(n)) continue;
      prev.set(n, cur);
      if (n === to) {
        const path = [to];
        let p: string | null | undefined = cur;
        while (p) {
          path.push(p);
          p = prev.get(p) ?? null;
        }
        return path.reverse();
      }
      q.push(n);
    }
  }
  return null;
}

/** Short label for floorplan annotation (3-level hierarchy). */
export function shortLabelFor(node: ArchNode): string {
  if (node.role === 'core') return node.label.replace('Core ', 'C');
  const block = CORE_BLOCKS.find((b) => b.role === node.role && b.label === node.label);
  if (block) return block.shortLabel;
  switch (node.role) {
    case 'slice': return node.label.replace('L3 Cache ', 'L3 ');
    case 'controller': return node.label.replace('Memory Controller ', 'DRAM ');
    case 'fabric': return 'Fabric';
    case 'io': return node.label.replace('I/O Complex ', 'I/O ');
    default: return node.label;
  }
}

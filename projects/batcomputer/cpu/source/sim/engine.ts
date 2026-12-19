import { buildArchitecture } from '../arch/model';
import type { CpuArchitecture } from '../arch/types';
import { getActiveCoreCount, type CoreCount } from '../cpu/layout';
import { CorePipeline, type CoreSnapshot, type SimEvent } from './core/pipeline';
import { formatHex, formatVal, shortPayload } from './explain';
import { defaultWorkload, encodeLabel, type Instruction } from './isa';
import { MemorySystem, type MemAccess } from './memory';

export type SimSpeed = 0.25 | 1 | 4 | 16 | 64;

export interface SimControls {
  playing: boolean;
  speed: SimSpeed;
}

export interface SimSignal {
  linkId: string;
  kind: 'data' | 'control' | 'coherency';
  /** 0–1 progress along the link for viz. */
  t: number;
  coreId: number;
  /** Short live payload from the sim (instruction, value, address). */
  payload: string;
  instruction?: string;
  addr?: number;
  value?: number;
}

export interface SimStats {
  retired: number;
  /** Approximate retired ops per cycle across all cores. */
  ipc: number;
  l1iHits: number;
  l1iMisses: number;
  l1dHits: number;
  l1dMisses: number;
  l3Hits: number;
  l3Misses: number;
  workloadId: string;
}

export interface SimSnapshot {
  cycle: number;
  controls: SimControls;
  cores: CoreSnapshot[];
  /** Arch node id → activity 0–1 (includes uncore). */
  nodeActivity: Record<string, number>;
  /** Arch node id → live payload text from the current sim state. */
  nodePayload: Record<string, string>;
  /** Transient signals for electrical viz (Phase 4). */
  signals: SimSignal[];
  /** Events produced on the latest cycle, for narration. */
  events: SimEvent[];
  lastAccess: MemAccess | null;
  l3: { hits: number; misses: number };
  dramWrites: number;
  stats: SimStats;
  workloadId: string;
}

/**
 * Multicore simulation host. Pure logic — renderer reads snapshots only.
 */
export class Simulator {
  readonly arch: CpuArchitecture;
  readonly mem: MemorySystem;
  readonly cores: CorePipeline[];
  cycle = 0;
  controls: SimControls = { playing: true, speed: 4 };
  private program: Instruction[];
  private signals: SimSignal[] = [];
  private dramWrites = 0;
  private accum = 0;
  workloadId = 'demo';
  afterTick: (() => void) | null = null;

  constructor(coreCount: CoreCount = getActiveCoreCount()) {
    this.arch = buildArchitecture(coreCount);
    this.mem = new MemorySystem(coreCount);
    this.cores = Array.from({ length: coreCount }, (_, i) => new CorePipeline(i, this.mem));
    this.program = defaultWorkload();
    this.reset();
  }

  loadWorkload(id: string, program: Instruction[]): void {
    this.workloadId = id;
    this.reset(program);
  }

  reset(program?: Instruction[]): void {
    if (program) this.program = program;
    this.cycle = 0;
    this.accum = 0;
    this.signals = [];
    this.dramWrites = 0;
    this.mem.clearAccessLog();
    // Stagger cores slightly so the die doesn't blink in lockstep
    for (const core of this.cores) {
      core.reset(this.program);
      for (let i = 0; i < core.id * 3; i++) core.tick();
    }
    this.cycle = 0;
    this.signals = [];
    this.mem.clearAccessLog();
  }

  setPlaying(playing: boolean): void {
    this.controls.playing = playing;
  }

  setSpeed(speed: SimSpeed): void {
    this.controls.speed = speed;
  }

  step(n = 1): void {
    for (let i = 0; i < n; i++) this.tickOnce();
  }

  /** Advance from wall-clock dt (seconds). */
  update(dt: number): void {
    if (!this.controls.playing) return;
    this.accum += dt * this.controls.speed * 8; // ~8 Hz at speed 1
    const steps = Math.min(64, Math.floor(this.accum));
    this.accum -= steps;
    for (let i = 0; i < steps; i++) this.tickOnce();
  }

  private tickOnce(): void {
    const beforeWrites = this.countDramTraffic();
    for (const core of this.cores) core.tick();
    this.cycle += 1;
    this.dramWrites += Math.max(0, this.countDramTraffic() - beforeWrites);
    this.emitSignals();
    this.ageSignals();
    this.afterTick?.();
  }

  parkAll(): void {
    for (const core of this.cores) {
      core.loadProgram([{ op: 'HALT', label: 'idle' }]);
      core.halted = true;
    }
  }

  assignCore(id: number, program: Instruction[]): void {
    const core = this.cores[id];
    if (!core) return;
    core.loadProgram(program);
  }

  private countDramTraffic(): number {
    return this.mem.l3.stats.misses;
  }

  private emitSignals(): void {
    const detail = (this.arch.cores[0]?.componentIds.length ?? 1) > 1;
    for (const core of this.cores) {
      const snap = core.snapshot();
      for (const op of snap.inFlight) {
        const link = this.stageLink(core.id, op.stage, op.insn.op, detail);
        if (!link) continue;
        this.signals.push({
          linkId: link.id,
          kind: link.kind,
          t: 0,
          coreId: core.id,
          payload: shortPayload(op),
          instruction: encodeLabel(op.insn),
          addr: op.addr ?? op.pc * 4,
          value: op.memValue ?? op.result
        });
      }

      const access = this.mem.consumeFreshData(core.id);
      if (access && !access.hitL1) {
        const l3 = this.l3ForCore(core.id);
        const fill = access.hitL3 ? 'L3 hit' : 'DRAM fill';
        this.signals.push({
          linkId: `core-${core.id}-${l3}-d`,
          kind: 'data',
          t: 0,
          coreId: core.id,
          payload: `${access.write ? 'ST' : 'LD'} ${formatHex(access.addr)}=${formatVal(access.value)} ${fill}`,
          addr: access.addr,
          value: access.value
        });
        if (!access.hitL3) {
          const memLink = l3 === 'l3-s' || l3 === 'l3-e' ? 'mem-s-l3' : 'mem-n-l3';
          this.signals.push({
            linkId: memLink,
            kind: 'data',
            t: 0,
            coreId: core.id,
            payload: `DRAM ${formatHex(access.addr)}=${formatVal(access.value)}`,
            addr: access.addr,
            value: access.value
          });
        }
      }

      const ifetch = snap.inFlight.find((op) => op.stage === 'fetch' && op.fetchHitL1 === false);
      if (ifetch) {
        const l3 = this.l3ForCore(core.id);
        this.signals.push({
          linkId: `core-${core.id}-${l3}-i`,
          kind: 'data',
          t: 0,
          coreId: core.id,
          payload: `I$ fill PC ${ifetch.pc} ${formatHex(ifetch.pc * 4)}`,
          instruction: encodeLabel(ifetch.insn),
          addr: ifetch.pc * 4
        });
      }

      if (snap.events.some((e) => e.explain.includes('branch is taken') || e.explain.includes('jumped'))) {
        this.signals.push({
          linkId: `core-${core.id}-fabric-coh`,
          kind: 'coherency',
          t: 0,
          coreId: core.id,
          payload: `redirect PC ${snap.pc}`
        });
      }
    }
    // Cap signal buffer
    if (this.signals.length > 120) this.signals.splice(0, this.signals.length - 120);
  }

  private l3ForCore(coreId: number): string {
    const cols = Math.ceil(Math.sqrt(this.cores.length));
    const rows = Math.ceil(this.cores.length / cols);
    const row = Math.floor(coreId / cols);
    return row < rows / 2 ? 'l3-n' : 'l3-s';
  }

  private stageLink(
    coreId: number,
    stage: string,
    opcode: string,
    detail: boolean
  ): { id: string; kind: SimSignal['kind'] } | null {
    const p = `core-${coreId}`;
    if (!detail) {
      return { id: `${p}-fabric-coh`, kind: stage === 'execute' ? 'control' : 'data' };
    }
    switch (stage) {
      case 'fetch':
        return { id: `${p}-fetch`, kind: 'data' };
      case 'decode':
        return { id: `${p}-fe-dec`, kind: 'data' };
      case 'execute':
        if (opcode === 'LD' || opcode === 'ST') return { id: `${p}-sch-agu`, kind: 'data' };
        if (opcode === 'BEQ' || opcode === 'BNE' || opcode === 'JMP') return { id: `${p}-fe-br`, kind: 'control' };
        return { id: `${p}-sch-alu`, kind: 'data' };
      case 'memory':
        return { id: `${p}-agu-l1d`, kind: 'data' };
      case 'writeback':
        if (opcode === 'LD' || opcode === 'ST') return { id: `${p}-l1d-rob`, kind: 'data' };
        return { id: `${p}-alu-rob`, kind: 'data' };
      default:
        return { id: `${p}-sch-rob`, kind: 'control' };
    }
  }

  private ageSignals(): void {
    for (const s of this.signals) s.t += 0.18;
    this.signals = this.signals.filter((s) => s.t < 1);
  }

  snapshot(): SimSnapshot {
    const cores = this.cores.map((c) => c.snapshot());
    const nodeActivity: Record<string, number> = {};
    const nodePayload: Record<string, string> = {};
    const events: SimEvent[] = [];

    for (const core of cores) {
      nodeActivity[`core-${core.id}`] = core.halted && core.inFlight.length === 0 ? 0.05 : 0.35;
      if (core.blockPayload.core) nodePayload[`core-${core.id}`] = core.blockPayload.core;
      for (const [block, value] of Object.entries(core.blockActivity)) {
        nodeActivity[`core-${core.id}-${block}`] = value;
        if (value > 0) {
          nodeActivity[`core-${core.id}`] = Math.max(nodeActivity[`core-${core.id}`], value * 0.6);
        }
      }
      for (const [block, text] of Object.entries(core.blockPayload)) {
        if (block === 'core') continue;
        nodePayload[`core-${core.id}-${block}`] = text;
      }
      events.push(...core.events);
    }

    // Uncore activity from recent signals / cache traffic
    let l3Act = 0;
    let fabAct = 0;
    let memAct = 0;
    for (const s of this.signals) {
      if (s.linkId.includes('l3')) l3Act = Math.max(l3Act, 1 - s.t);
      if (s.linkId.includes('fabric') || s.kind === 'coherency') fabAct = Math.max(fabAct, 1 - s.t);
      if (s.linkId.includes('mem')) memAct = Math.max(memAct, 1 - s.t);
    }
    for (const id of ['l3-n', 'l3-s', 'l3-e', 'l3-w']) nodeActivity[id] = l3Act * 0.8;
    nodeActivity.fabric = Math.max(fabAct, l3Act * 0.4);
    nodeActivity['mem-n'] = memAct || l3Act * 0.3;
    nodeActivity['mem-s'] = memAct || l3Act * 0.3;
    nodeActivity['io-w'] = 0.05;
    nodeActivity['io-e'] = 0.05;

    const last = this.mem.lastAccess;
    if (last) {
      const tag = `${last.write ? 'ST' : last.instruction ? 'I$' : 'LD'} ${formatHex(last.addr)}=${formatVal(last.value)}`;
      const hit = last.hitL1 ? 'L1 hit' : last.hitL3 ? 'L3 hit' : 'DRAM';
      if (!last.hitL1) {
        const l3 = this.l3ForCore(last.core);
        nodePayload[l3] = `${tag} ${hit}`;
      }
      if (!last.hitL3 && !last.hitL1) {
        nodePayload[this.l3ForCore(last.core) === 'l3-s' ? 'mem-s' : 'mem-n'] = tag;
      }
      if (!last.hitL1) nodePayload.fabric = tag;
    }

    const retired = cores.reduce((n, c) => n + c.retired, 0);
    let l1iHits = 0;
    let l1iMisses = 0;
    let l1dHits = 0;
    let l1dMisses = 0;
    for (let i = 0; i < this.mem.l1i.length; i++) {
      l1iHits += this.mem.l1i[i].stats.hits;
      l1iMisses += this.mem.l1i[i].stats.misses;
      l1dHits += this.mem.l1d[i].stats.hits;
      l1dMisses += this.mem.l1d[i].stats.misses;
    }

    return {
      cycle: this.cycle,
      controls: { ...this.controls },
      cores,
      nodeActivity,
      nodePayload,
      signals: this.signals.map((s) => ({ ...s })),
      events,
      lastAccess: this.mem.lastAccess ? { ...this.mem.lastAccess } : null,
      l3: { hits: this.mem.l3.stats.hits, misses: this.mem.l3.stats.misses },
      dramWrites: this.dramWrites,
      workloadId: this.workloadId,
      stats: {
        retired,
        ipc: this.cycle > 0 ? retired / this.cycle : 0,
        l1iHits,
        l1iMisses,
        l1dHits,
        l1dMisses,
        l3Hits: this.mem.l3.stats.hits,
        l3Misses: this.mem.l3.stats.misses,
        workloadId: this.workloadId
      }
    };
  }
}

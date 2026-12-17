import { buildArchitecture } from '../arch/model';
import type { CpuArchitecture } from '../arch/types';
import { getActiveCoreCount, type CoreCount } from '../cpu/layout';
import { CorePipeline, type CoreSnapshot } from './core/pipeline';
import { defaultWorkload, type Instruction } from './isa';
import { MemorySystem } from './memory';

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
  /** Transient signals for electrical viz (Phase 4). */
  signals: SimSignal[];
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
    // Stagger cores slightly so the die doesn't blink in lockstep
    for (const core of this.cores) {
      core.reset(this.program);
      for (let i = 0; i < core.id * 3; i++) core.tick();
    }
    this.cycle = 0;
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
  }

  private countDramTraffic(): number {
    return this.mem.l3.stats.misses;
  }

  private emitSignals(): void {
    for (const core of this.cores) {
      const snap = core.snapshot();
      for (const op of snap.inFlight) {
        const link = this.stageLink(core.id, op.stage);
        if (!link) continue;
        this.signals.push({
          linkId: link.id,
          kind: link.kind,
          t: 0,
          coreId: core.id
        });
      }
      // L1D miss → L3 traffic
      if ((snap.blockActivity.l1d ?? 0) > 0.5 && this.mem.l1d[core.id].stats.misses > 0) {
        const l3 = core.id < 2 ? 'l3-n' : 'l3-s';
        this.signals.push({
          linkId: `core-${core.id}-${l3}-d`,
          kind: 'data',
          t: 0,
          coreId: core.id
        });
      }
    }
    // Cap signal buffer
    if (this.signals.length > 120) this.signals.splice(0, this.signals.length - 120);
  }

  private stageLink(coreId: number, stage: string): { id: string; kind: SimSignal['kind'] } | null {
    const p = `core-${coreId}`;
    switch (stage) {
      case 'fetch':
        return { id: `${p}-fetch`, kind: 'data' };
      case 'decode':
        return { id: `${p}-fe-dec`, kind: 'data' };
      case 'execute':
        return { id: `${p}-sch-alu`, kind: 'data' };
      case 'memory':
        return { id: `${p}-agu-l1d`, kind: 'data' };
      case 'writeback':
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

    for (const core of cores) {
      nodeActivity[`core-${core.id}`] = core.halted && core.inFlight.length === 0 ? 0.05 : 0.35;
      for (const [block, value] of Object.entries(core.blockActivity)) {
        nodeActivity[`core-${core.id}-${block}`] = value;
        if (value > 0) {
          nodeActivity[`core-${core.id}`] = Math.max(nodeActivity[`core-${core.id}`], value * 0.6);
        }
      }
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
      signals: this.signals.map((s) => ({ ...s })),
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

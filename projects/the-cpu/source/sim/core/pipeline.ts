import { encodeLabel, type InFlightOp, type Instruction, type PipelineStage } from '../isa';
import { explainOp, shortPayload, stageNodeId } from '../explain';
import type { MemorySystem } from '../memory';

const STAGE_ORDER: PipelineStage[] = ['fetch', 'decode', 'execute', 'memory', 'writeback', 'retire'];

export interface SimEvent {
  coreId: number;
  stage: PipelineStage | 'cache';
  nodeId: string;
  instruction: string;
  payload: string;
  explain: string;
  addr?: number;
  value?: number;
}

export interface CoreSnapshot {
  id: number;
  pc: number;
  halted: boolean;
  regs: number[];
  inFlight: InFlightOp[];
  /** Activity 0–1 per architectural block id suffix (frontend, alu, …). */
  blockActivity: Record<string, number>;
  /** Live payload text keyed by block suffix (alu, l1d, …) plus `core`. */
  blockPayload: Record<string, string>;
  retired: number;
  cycles: number;
  lastRetired: string | null;
  lastExplain: string | null;
  events: SimEvent[];
}

export class CorePipeline {
  readonly regs = new Int32Array(32);
  pc = 0;
  halted = false;
  cycles = 0;
  retired = 0;
  lastRetired: string | null = null;
  lastExplain: string | null = null;
  readonly inFlight: InFlightOp[] = [];
  readonly events: SimEvent[] = [];
  private nextOpId = 1;
  private program: Instruction[] = [];
  private imem: Instruction[] = [];
  private flushAfterId: number | null = null;
  private redirectPc: number | null = null;

  constructor(
    readonly id: number,
    private readonly mem: MemorySystem,
    private readonly issueWidth = 1
  ) {}

  loadProgram(program: Instruction[], basePc = 0): void {
    this.program = program;
    this.imem = program;
    this.pc = basePc;
    this.halted = false;
    this.cycles = 0;
    this.retired = 0;
    this.lastRetired = null;
    this.lastExplain = null;
    this.inFlight.length = 0;
    this.events.length = 0;
    this.regs.fill(0);
    this.nextOpId = 1;
    this.flushAfterId = null;
    this.redirectPc = null;
  }

  reset(program?: Instruction[]): void {
    this.loadProgram(program ?? this.program, 0);
  }

  tick(): void {
    this.events.length = 0;
    if (this.halted && this.inFlight.length === 0) {
      this.cycles += 1;
      return;
    }

    this.advanceStages();
    this.applyRedirect();
    this.issue();
    this.cycles += 1;
  }

  private emit(op: InFlightOp, stage: PipelineStage | 'cache', nodeId: string): void {
    const event: SimEvent = {
      coreId: this.id,
      stage,
      nodeId,
      instruction: encodeLabel(op.insn),
      payload: shortPayload(op),
      explain: explainOp(this.id, op, stage === 'cache' ? op.stage : stage),
      addr: op.addr,
      value: op.memValue ?? op.result
    };
    this.events.push(event);
    this.lastExplain = event.explain;
  }

  private applyRedirect(): void {
    if (this.redirectPc === null || this.flushAfterId === null) return;
    const keep = this.inFlight.filter((x) => x.id <= this.flushAfterId!);
    this.inFlight.length = 0;
    this.inFlight.push(...keep);
    this.pc = this.redirectPc;
    this.halted = false;
    this.redirectPc = null;
    this.flushAfterId = null;
  }

  private issue(): void {
    if (this.halted) return;
    let issued = 0;
    while (issued < this.issueWidth && this.inFlight.length < 8) {
      if (this.pc < 0 || this.pc >= this.imem.length) {
        this.halted = true;
        break;
      }
      const fetch = this.mem.readWord(this.id, this.pc * 4, true);
      const insn = this.imem[this.pc];
      const op: InFlightOp = {
        id: this.nextOpId++,
        pc: this.pc,
        insn,
        stage: 'fetch',
        age: 0,
        fetchHitL1: fetch.hitL1,
        fetchHitL3: fetch.hitL3
      };
      this.inFlight.push(op);
      this.emit(op, 'fetch', `core-${this.id}-l1i`);
      this.pc += 1;
      issued += 1;
      if (insn.op === 'HALT') {
        this.halted = true;
        break;
      }
    }
  }

  private advanceStages(): void {
    const survivors: InFlightOp[] = [];

    for (const op of this.inFlight) {
      op.age += 1;

      if (op.stage === 'decode') this.emit(op, 'decode', `core-${this.id}-decode`);
      if (op.stage === 'execute') {
        this.execute(op);
        this.emit(op, 'execute', stageNodeId(this.id, { ...op, stage: 'execute' }));
      }
      if (op.stage === 'memory') {
        this.memory(op);
        this.emit(op, 'memory', `core-${this.id}-l1d`);
      }
      if (op.stage === 'writeback') {
        this.writeback(op);
        this.emit(op, 'writeback', `core-${this.id}-rob`);
      }

      const idx = STAGE_ORDER.indexOf(op.stage);
      const next = STAGE_ORDER[idx + 1];

      if (!next || next === 'retire') {
        this.retire(op);
        continue;
      }

      op.stage = next;
      survivors.push(op);
    }

    this.inFlight.length = 0;
    this.inFlight.push(...survivors);
  }

  private execute(op: InFlightOp): void {
    const { insn } = op;
    const rs1 = this.regs[insn.rs1 ?? 0] | 0;
    const rs2 = this.regs[insn.rs2 ?? 0] | 0;
    op.rs1Val = rs1;
    op.rs2Val = rs2;
    switch (insn.op) {
      case 'ADD':
        op.result = (rs1 + rs2) | 0;
        break;
      case 'SUB':
        op.result = (rs1 - rs2) | 0;
        break;
      case 'AND':
        op.result = rs1 & rs2;
        break;
      case 'OR':
        op.result = rs1 | rs2;
        break;
      case 'XOR':
        op.result = rs1 ^ rs2;
        break;
      case 'ADDI':
        op.result = (rs1 + (insn.imm ?? 0)) | 0;
        break;
      case 'LD':
      case 'ST':
        op.addr = (rs1 + (insn.imm ?? 0)) | 0;
        if (insn.op === 'ST') op.memValue = rs2;
        break;
      case 'BEQ':
        if (rs1 === rs2) this.queueRedirect(op, insn.imm ?? 0);
        break;
      case 'BNE':
        if (rs1 !== rs2) this.queueRedirect(op, insn.imm ?? 0);
        break;
      case 'JMP':
        this.queueRedirect(op, insn.imm ?? 0);
        break;
      default:
        op.result = 0;
    }
  }

  private queueRedirect(op: InFlightOp, targetPc: number): void {
    this.redirectPc = targetPc;
    this.flushAfterId = op.id;
    op.mispredicted = true;
  }

  private memory(op: InFlightOp): void {
    const { insn } = op;
    if (insn.op === 'LD' && op.addr !== undefined) {
      const read = this.mem.readWord(this.id, op.addr >>> 0, false);
      op.result = read.value | 0;
      op.memValue = read.value | 0;
      op.cacheHitL1 = read.hitL1;
      op.cacheHitL3 = read.hitL3;
    } else if (insn.op === 'ST' && op.addr !== undefined) {
      const value = this.regs[insn.rs2 ?? 0] | 0;
      const wr = this.mem.writeWord(this.id, op.addr >>> 0, value);
      op.memValue = value;
      op.cacheHitL1 = wr.hitL1;
      op.cacheHitL3 = wr.hitL3;
    }
  }

  private writeback(op: InFlightOp): void {
    const { insn } = op;
    if (insn.rd === undefined || insn.rd === 0 || op.result === undefined) return;
    if (insn.op === 'ST' || insn.op === 'BEQ' || insn.op === 'BNE' || insn.op === 'JMP' || insn.op === 'NOP' || insn.op === 'HALT') {
      return;
    }
    this.regs[insn.rd] = op.result;
  }

  private retire(op: InFlightOp): void {
    op.retired = true;
    this.retired += 1;
    this.lastRetired = encodeLabel(op.insn);
    this.emit(op, 'retire', `core-${this.id}-rob`);
    if (op.insn.op === 'HALT') this.halted = true;
  }

  snapshot(): CoreSnapshot {
    const blockActivity: Record<string, number> = {
      l1i: 0, frontend: 0, decode: 0, rename: 0, scheduler: 0, rob: 0,
      alu: 0, agu: 0, fpu: 0, l1d: 0, tlb: 0, branch: 0
    };
    const blockPayload: Record<string, string> = {};

    for (const op of this.inFlight) {
      const payload = shortPayload(op);
      switch (op.stage) {
        case 'fetch':
          blockActivity.l1i = 1;
          blockActivity.frontend = 1;
          blockActivity.tlb = Math.max(blockActivity.tlb, 0.4);
          blockPayload.l1i = payload;
          blockPayload.frontend = encodeLabel(op.insn);
          blockPayload.core = payload;
          break;
        case 'decode':
          blockActivity.decode = 1;
          blockActivity.rename = 0.7;
          blockPayload.decode = encodeLabel(op.insn);
          blockPayload.rename = encodeLabel(op.insn);
          blockPayload.core = payload;
          break;
        case 'execute': {
          blockActivity.scheduler = 1;
          blockPayload.scheduler = encodeLabel(op.insn);
          const opName = op.insn.op;
          if (opName === 'LD' || opName === 'ST') {
            blockActivity.agu = 1;
            blockPayload.agu = payload;
          } else if (opName === 'BEQ' || opName === 'BNE' || opName === 'JMP') {
            blockActivity.branch = 1;
            blockPayload.branch = payload;
          } else {
            blockActivity.alu = 1;
            blockPayload.alu = payload;
          }
          blockPayload.core = payload;
          break;
        }
        case 'memory':
          blockActivity.l1d = 1;
          blockActivity.agu = Math.max(blockActivity.agu, 0.5);
          if (op.insn.op === 'LD' || op.insn.op === 'ST') blockPayload.l1d = payload;
          blockPayload.core = payload;
          break;
        case 'writeback':
        case 'retire':
          blockActivity.rob = 1;
          blockPayload.rob = payload;
          blockPayload.core = payload;
          break;
      }
    }

    if (this.inFlight.length === 0 && !this.halted) {
      blockActivity.frontend = 0.15;
    }

    const live = Object.values(blockPayload)[0];
    if (!blockPayload.core && live) blockPayload.core = live;
    if (!blockPayload.core && this.lastRetired) blockPayload.core = this.lastRetired;

    return {
      id: this.id,
      pc: this.pc,
      halted: this.halted,
      regs: Array.from(this.regs),
      inFlight: this.inFlight.map((o) => ({ ...o, insn: { ...o.insn } })),
      blockActivity,
      blockPayload,
      retired: this.retired,
      cycles: this.cycles,
      lastRetired: this.lastRetired,
      lastExplain: this.lastExplain,
      events: this.events.map((e) => ({ ...e }))
    };
  }
}

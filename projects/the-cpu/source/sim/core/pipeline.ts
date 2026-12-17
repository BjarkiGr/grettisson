import { encodeLabel, type InFlightOp, type Instruction, type PipelineStage } from '../isa';
import type { MemorySystem } from '../memory';

const STAGE_ORDER: PipelineStage[] = ['fetch', 'decode', 'execute', 'memory', 'writeback', 'retire'];

export interface CoreSnapshot {
  id: number;
  pc: number;
  halted: boolean;
  regs: number[];
  inFlight: InFlightOp[];
  /** Activity 0–1 per architectural block id suffix (frontend, alu, …). */
  blockActivity: Record<string, number>;
  retired: number;
  cycles: number;
  lastRetired: string | null;
}

export class CorePipeline {
  readonly regs = new Int32Array(32);
  pc = 0;
  halted = false;
  cycles = 0;
  retired = 0;
  lastRetired: string | null = null;
  readonly inFlight: InFlightOp[] = [];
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
    this.inFlight.length = 0;
    this.regs.fill(0);
    this.nextOpId = 1;
    this.flushAfterId = null;
    this.redirectPc = null;
  }

  reset(program?: Instruction[]): void {
    this.loadProgram(program ?? this.program, 0);
  }

  tick(): void {
    if (this.halted && this.inFlight.length === 0) {
      this.cycles += 1;
      return;
    }

    this.advanceStages();
    this.applyRedirect();
    this.issue();
    this.cycles += 1;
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
      this.mem.readWord(this.id, this.pc * 4, true);
      const insn = this.imem[this.pc];
      this.inFlight.push({
        id: this.nextOpId++,
        pc: this.pc,
        insn,
        stage: 'fetch',
        age: 0
      });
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

      if (op.stage === 'execute') this.execute(op);
      if (op.stage === 'memory') this.memory(op);
      if (op.stage === 'writeback') this.writeback(op);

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
      op.result = this.mem.readWord(this.id, op.addr >>> 0, false).value | 0;
    } else if (insn.op === 'ST' && op.addr !== undefined) {
      this.mem.writeWord(this.id, op.addr >>> 0, this.regs[insn.rs2 ?? 0] | 0);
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
    if (op.insn.op === 'HALT') this.halted = true;
  }

  snapshot(): CoreSnapshot {
    const blockActivity: Record<string, number> = {
      l1i: 0, frontend: 0, decode: 0, rename: 0, scheduler: 0, rob: 0,
      alu: 0, agu: 0, fpu: 0, l1d: 0, tlb: 0, branch: 0
    };

    for (const op of this.inFlight) {
      switch (op.stage) {
        case 'fetch':
          blockActivity.l1i = 1;
          blockActivity.frontend = 1;
          blockActivity.tlb = Math.max(blockActivity.tlb, 0.4);
          break;
        case 'decode':
          blockActivity.decode = 1;
          blockActivity.rename = 0.7;
          break;
        case 'execute': {
          blockActivity.scheduler = 1;
          const opName = op.insn.op;
          if (opName === 'LD' || opName === 'ST') blockActivity.agu = 1;
          else if (opName === 'BEQ' || opName === 'BNE' || opName === 'JMP') blockActivity.branch = 1;
          else blockActivity.alu = 1;
          break;
        }
        case 'memory':
          blockActivity.l1d = 1;
          blockActivity.agu = Math.max(blockActivity.agu, 0.5);
          break;
        case 'writeback':
        case 'retire':
          blockActivity.rob = 1;
          break;
      }
    }

    if (this.inFlight.length === 0 && !this.halted) {
      blockActivity.frontend = 0.15;
    }

    return {
      id: this.id,
      pc: this.pc,
      halted: this.halted,
      regs: Array.from(this.regs),
      inFlight: this.inFlight.map((o) => ({ ...o, insn: { ...o.insn } })),
      blockActivity,
      retired: this.retired,
      cycles: this.cycles,
      lastRetired: this.lastRetired
    };
  }
}

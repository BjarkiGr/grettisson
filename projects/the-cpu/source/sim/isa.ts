/** Tiny RISC-like ISA for The CPU simulator. No Three.js. */

export type Opcode =
  | 'NOP'
  | 'ADD'
  | 'SUB'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'ADDI'
  | 'LD'
  | 'ST'
  | 'BEQ'
  | 'BNE'
  | 'JMP'
  | 'HALT';

export interface Instruction {
  op: Opcode;
  rd?: number;
  rs1?: number;
  rs2?: number;
  imm?: number;
  /** Human label for educational / inspector views. */
  label?: string;
}

export type PipelineStage = 'fetch' | 'decode' | 'execute' | 'memory' | 'writeback' | 'retire';

export interface InFlightOp {
  id: number;
  pc: number;
  insn: Instruction;
  stage: PipelineStage;
  age: number;
  /** Result after execute (for ALU / load). */
  result?: number;
  /** Effective address for LD/ST. */
  addr?: number;
  mispredicted?: boolean;
  retired?: boolean;
  /** Operand snapshot captured at execute. */
  rs1Val?: number;
  rs2Val?: number;
  /** Load/store data value. */
  memValue?: number;
  cacheHitL1?: boolean;
  cacheHitL3?: boolean;
  fetchHitL1?: boolean;
  fetchHitL3?: boolean;
}

export function encodeLabel(insn: Instruction): string {
  if (insn.label) return insn.label;
  const r = (n?: number) => (n === undefined ? '' : `r${n}`);
  switch (insn.op) {
    case 'NOP':
    case 'HALT':
      return insn.op;
    case 'JMP':
      return `JMP ${insn.imm ?? 0}`;
    case 'ADDI':
      return `ADDI ${r(insn.rd)}, ${r(insn.rs1)}, ${insn.imm ?? 0}`;
    case 'LD':
      return `LD ${r(insn.rd)}, ${insn.imm ?? 0}(${r(insn.rs1)})`;
    case 'ST':
      return `ST ${r(insn.rs2)}, ${insn.imm ?? 0}(${r(insn.rs1)})`;
    case 'BEQ':
    case 'BNE':
      return `${insn.op} ${r(insn.rs1)}, ${r(insn.rs2)}, ${insn.imm ?? 0}`;
    default:
      return `${insn.op} ${r(insn.rd)}, ${r(insn.rs1)}, ${r(insn.rs2)}`;
  }
}

/** Demo program: compute a short mixed ALU + memory loop. */
export function demoProgram(): Instruction[] {
  // r1 = 0; r2 = 1; r3 = 8 (iters); loop: r1 += r2; store; r2++; r3--; bne
  return [
    { op: 'ADDI', rd: 1, rs1: 0, imm: 0, label: 'r1 = 0' },
    { op: 'ADDI', rd: 2, rs1: 0, imm: 1, label: 'r2 = 1' },
    { op: 'ADDI', rd: 3, rs1: 0, imm: 8, label: 'r3 = 8' },
    { op: 'ADDI', rd: 4, rs1: 0, imm: 0x100, label: 'r4 = &buf' },
    { op: 'ADD', rd: 1, rs1: 1, rs2: 2, label: 'r1 += r2' },
    { op: 'ST', rs1: 4, rs2: 1, imm: 0, label: 'store r1' },
    { op: 'ADDI', rd: 2, rs1: 2, imm: 1, label: 'r2++' },
    { op: 'ADDI', rd: 4, rs1: 4, imm: 4, label: 'buf++' },
    { op: 'SUB', rd: 3, rs1: 3, rs2: 2, label: 'r3 -= 1 (via r2=…)' },
    // fix: use ADDI -1 for decrement — rewrite for clarity
    { op: 'ADDI', rd: 3, rs1: 3, imm: -1, label: 'r3--' },
    { op: 'BNE', rs1: 3, rs2: 0, imm: 4, label: 'loop if r3≠0' },
    { op: 'LD', rd: 5, rs1: 4, imm: -4, label: 'reload last' },
    { op: 'HALT', label: 'done' }
  ];
}

/** Cleaner demo used by the simulator (replaces the draft above). */
export function defaultWorkload(): Instruction[] {
  return [
    { op: 'ADDI', rd: 1, rs1: 0, imm: 0, label: 'clear acc' },
    { op: 'ADDI', rd: 2, rs1: 0, imm: 1, label: 'step = 1' },
    { op: 'ADDI', rd: 3, rs1: 0, imm: 12, label: 'iters = 12' },
    { op: 'ADDI', rd: 4, rs1: 0, imm: 0x200, label: 'ptr = 0x200' },
    { op: 'ADD', rd: 1, rs1: 1, rs2: 2, label: 'acc += step' },
    { op: 'ST', rs1: 4, rs2: 1, imm: 0, label: '*ptr = acc' },
    { op: 'ADDI', rd: 4, rs1: 4, imm: 4, label: 'ptr += 4' },
    { op: 'ADDI', rd: 2, rs1: 2, imm: 1, label: 'step++' },
    { op: 'ADDI', rd: 3, rs1: 3, imm: -1, label: 'iters--' },
    { op: 'BNE', rs1: 3, rs2: 0, imm: 4, label: 'loop' },
    { op: 'LD', rd: 5, rs1: 4, imm: -4, label: 'load last' },
    { op: 'ADD', rd: 6, rs1: 5, rs2: 1, label: 'checksum' },
    { op: 'JMP', imm: 0, label: 'restart' }
  ];
}

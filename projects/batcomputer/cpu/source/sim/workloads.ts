import type { Instruction } from './isa';
import { defaultWorkload } from './isa';

export interface Workload {
  id: string;
  label: string;
  blurb: string;
  /** Program loaded onto every core (offset per core handled by sim stagger). */
  program: Instruction[];
}

const idle: Instruction[] = [
  { op: 'NOP', label: 'idle' },
  { op: 'NOP', label: 'idle' },
  { op: 'NOP', label: 'idle' },
  { op: 'JMP', imm: 0, label: 'spin' }
];

const computeBound: Instruction[] = [
  { op: 'ADDI', rd: 1, rs1: 0, imm: 1, label: 'x=1' },
  { op: 'ADDI', rd: 2, rs1: 0, imm: 1, label: 'y=1' },
  { op: 'ADD', rd: 3, rs1: 1, rs2: 2, label: 'z=x+y' },
  { op: 'XOR', rd: 1, rs1: 3, rs2: 2, label: 'x^=y' },
  { op: 'ADD', rd: 2, rs1: 1, rs2: 3, label: 'y+=z' },
  { op: 'AND', rd: 3, rs1: 1, rs2: 2, label: 'z&=x' },
  { op: 'OR', rd: 1, rs1: 2, rs2: 3, label: 'x|=z' },
  { op: 'SUB', rd: 2, rs1: 1, rs2: 3, label: 'y-=z' },
  { op: 'JMP', imm: 2, label: 'loop compute' }
];

const memoryBound: Instruction[] = [
  { op: 'ADDI', rd: 1, rs1: 0, imm: 0x300, label: 'ptr' },
  { op: 'ADDI', rd: 2, rs1: 0, imm: 0, label: 'acc' },
  { op: 'ADDI', rd: 3, rs1: 0, imm: 32, label: 'n' },
  { op: 'LD', rd: 4, rs1: 1, imm: 0, label: 'load' },
  { op: 'ADD', rd: 2, rs1: 2, rs2: 4, label: 'acc+=' },
  { op: 'ST', rs1: 1, rs2: 2, imm: 0, label: 'store' },
  { op: 'ADDI', rd: 1, rs1: 1, imm: 64, label: 'ptr+=64' },
  { op: 'ADDI', rd: 3, rs1: 3, imm: -1, label: 'n--' },
  { op: 'BNE', rs1: 3, rs2: 0, imm: 3, label: 'loop mem' },
  { op: 'ADDI', rd: 1, rs1: 0, imm: 0x300, label: 'rewind' },
  { op: 'JMP', imm: 2, label: 'again' }
];

const branchy: Instruction[] = [
  { op: 'ADDI', rd: 1, rs1: 0, imm: 0, label: 'i=0' },
  { op: 'ADDI', rd: 2, rs1: 0, imm: 1, label: 'one' },
  { op: 'ADDI', rd: 3, rs1: 0, imm: 20, label: 'limit' },
  { op: 'ADD', rd: 1, rs1: 1, rs2: 2, label: 'i++' },
  { op: 'AND', rd: 4, rs1: 1, rs2: 2, label: 'parity' },
  { op: 'BEQ', rs1: 4, rs2: 0, imm: 7, label: 'even?' },
  { op: 'ADD', rd: 5, rs1: 5, rs2: 2, label: 'odds++' },
  { op: 'JMP', imm: 8, label: 'join' },
  { op: 'ADD', rd: 6, rs1: 6, rs2: 2, label: 'evens++' },
  { op: 'BNE', rs1: 1, rs2: 3, imm: 3, label: 'loop' },
  { op: 'ADDI', rd: 1, rs1: 0, imm: 0, label: 'reset i' },
  { op: 'JMP', imm: 3, label: 'restart' }
];

export const WORKLOADS: Workload[] = [
  {
    id: 'demo',
    label: 'Demo loop',
    blurb: 'Mixed ALU + store loop used since Phase 3.',
    program: defaultWorkload()
  },
  {
    id: 'idle',
    label: 'Idle',
    blurb: 'Mostly NOPs — quiet die, light frontend traffic.',
    program: idle
  },
  {
    id: 'compute',
    label: 'Compute-bound',
    blurb: 'Tight ALU/logic loop — keep execution ports busy.',
    program: computeBound
  },
  {
    id: 'memory',
    label: 'Memory-bound',
    blurb: 'Strided loads/stores that miss L1 and climb the hierarchy.',
    program: memoryBound
  },
  {
    id: 'branchy',
    label: 'Branchy',
    blurb: 'Frequent taken/not-taken branches to exercise control flow.',
    program: branchy
  }
];

export function workloadById(id: string): Workload {
  return WORKLOADS.find((w) => w.id === id) ?? WORKLOADS[0];
}

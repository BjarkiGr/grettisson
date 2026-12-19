/** Human-readable explanations derived from real sim values. No Three.js. */

import { encodeLabel, type InFlightOp, type Instruction } from './isa';

export function formatHex(n: number): string {
  return `0x${(n >>> 0).toString(16)}`;
}

export function formatVal(n: number): string {
  const v = n | 0;
  if (v > 255 || v < -128) return formatHex(v);
  return String(v);
}

export function formatAddend(n: number): string {
  return n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`;
}

export function regName(n?: number): string {
  return n === undefined ? 'r?' : `r${n}`;
}

export function shortPayload(op: InFlightOp): string {
  const { insn } = op;
  const name = insn.op;
  switch (insn.op) {
    case 'ADD':
    case 'SUB':
    case 'AND':
    case 'OR':
    case 'XOR':
      if (op.result !== undefined && op.rs1Val !== undefined && op.rs2Val !== undefined) {
        return `${name} ${formatVal(op.rs1Val)},${formatVal(op.rs2Val)}→${formatVal(op.result)}`;
      }
      return `${name} ${regName(insn.rd)}`;
    case 'ADDI':
      if (op.result !== undefined && op.rs1Val !== undefined) {
        return `ADDI ${formatVal(op.rs1Val)} ${formatAddend(insn.imm ?? 0)} → ${formatVal(op.result)}`;
      }
      return `ADDI ${regName(insn.rd)} ${formatAddend(insn.imm ?? 0)}`;
    case 'LD':
      if (op.addr !== undefined) {
        const hit = op.cacheHitL1 === undefined ? '' : op.cacheHitL1 ? ' HIT' : ' MISS';
        const val = op.memValue !== undefined ? `=${formatVal(op.memValue)}` : '';
        return `LD ${formatHex(op.addr)}${val}${hit}`;
      }
      return `LD ${regName(insn.rd)}`;
    case 'ST':
      if (op.addr !== undefined) {
        const hit = op.cacheHitL1 === undefined ? '' : op.cacheHitL1 ? ' HIT' : ' MISS';
        const val = op.memValue !== undefined ? `=${formatVal(op.memValue)}` : '';
        return `ST ${formatHex(op.addr)}${val}${hit}`;
      }
      return `ST ${regName(insn.rs2)}`;
    case 'BEQ':
    case 'BNE':
      return op.mispredicted ? `${name} taken` : `${name} ${regName(insn.rs1)},${regName(insn.rs2)}`;
    case 'JMP':
      return `JMP ${insn.imm ?? 0}`;
    default:
      return insn.label ?? name;
  }
}

function aluVerb(op: Instruction['op']): string {
  switch (op) {
    case 'ADD':
      return 'adds';
    case 'SUB':
      return 'subtracts';
    case 'AND':
      return 'ANDs';
    case 'OR':
      return 'ORs';
    case 'XOR':
      return 'XORs';
    default:
      return 'computes';
  }
}

/** Readable sentence for the stage this op just completed or is sitting in. */
export function explainOp(coreId: number, op: InFlightOp, stage = op.stage): string {
  const who = `Core ${coreId}`;
  const insn = encodeLabel(op.insn);
  const { insn: i } = op;

  if (stage === 'fetch') {
    const hit =
      op.fetchHitL1 === undefined
        ? 'from the instruction cache'
        : op.fetchHitL1
          ? '— L1I hit'
          : op.fetchHitL3
            ? '— L1I miss, filled from L3'
            : '— L1I miss, filled from DRAM';
    return `${who} fetched ${insn} at PC ${op.pc} (address ${formatHex(op.pc * 4)}) ${hit}.`;
  }

  if (stage === 'decode') {
    return `${who} decoded ${insn}: ${decodeHint(i)}.`;
  }

  if (stage === 'execute') {
    if (i.op === 'LD' || i.op === 'ST') {
      const base = op.rs1Val !== undefined ? formatVal(op.rs1Val) : regName(i.rs1);
      const addr = op.addr !== undefined ? formatHex(op.addr) : '…';
      return `${who} AGU formed address ${addr} from ${regName(i.rs1)} (${base}) + ${i.imm ?? 0} for ${i.op}.`;
    }
    if (i.op === 'BEQ' || i.op === 'BNE' || i.op === 'JMP') {
      const taken = Boolean(op.mispredicted);
      if (i.op === 'JMP') return `${who} jumped to PC ${i.imm ?? 0}.`;
      const a = op.rs1Val !== undefined ? formatVal(op.rs1Val) : regName(i.rs1);
      const b = op.rs2Val !== undefined ? formatVal(op.rs2Val) : regName(i.rs2);
      const cmp = i.op === 'BEQ' ? (taken ? 'equal' : 'not equal') : taken ? 'not equal' : 'equal';
      return `${who} branch ${i.op}: ${regName(i.rs1)} (${a}) and ${regName(i.rs2)} (${b}) are ${cmp}, so the branch is ${taken ? 'taken' : 'not taken'}.`;
    }
    if (i.op === 'ADDI' && op.rs1Val !== undefined && op.result !== undefined) {
      return `${who} ALU computed ADDI: ${regName(i.rs1)} (${formatVal(op.rs1Val)}) ${formatAddend(i.imm ?? 0)} = ${formatVal(op.result)}.`;
    }
    if (op.rs1Val !== undefined && op.rs2Val !== undefined && op.result !== undefined) {
      return `${who} ALU ${aluVerb(i.op)} ${regName(i.rs1)} (${formatVal(op.rs1Val)}) and ${regName(i.rs2)} (${formatVal(op.rs2Val)}) → ${formatVal(op.result)}.`;
    }
    return `${who} executed ${insn}.`;
  }

  if (stage === 'memory') {
    if (i.op === 'LD' && op.addr !== undefined) {
      const val = op.memValue !== undefined ? formatVal(op.memValue) : '?';
      return `${who} loaded ${val} from ${formatHex(op.addr)} — ${cachePhrase(op)}.`;
    }
    if (i.op === 'ST' && op.addr !== undefined) {
      const val = op.memValue !== undefined ? formatVal(op.memValue) : formatVal(op.rs2Val ?? 0);
      return `${who} stored ${val} to ${formatHex(op.addr)} — ${cachePhrase(op)}.`;
    }
    return `${who} passed ${insn} through the memory stage (no data access).`;
  }

  if (stage === 'writeback' || stage === 'retire') {
    if (i.rd !== undefined && i.rd !== 0 && op.result !== undefined && i.op !== 'ST') {
      return `${who} wrote ${formatVal(op.result)} back to ${regName(i.rd)} and retired ${insn}.`;
    }
    return `${who} retired ${insn}.`;
  }

  return `${who} is working on ${insn}.`;
}

function decodeHint(i: Instruction): string {
  switch (i.op) {
    case 'ADD':
    case 'SUB':
    case 'AND':
    case 'OR':
    case 'XOR':
      return `${aluVerb(i.op).replace(/s$/, '')} ${regName(i.rs1)} and ${regName(i.rs2)}, write ${regName(i.rd)}`;
    case 'ADDI':
      return `add immediate ${i.imm ?? 0} to ${regName(i.rs1)}, write ${regName(i.rd)}`;
    case 'LD':
      return `load memory at ${regName(i.rs1)}+${i.imm ?? 0} into ${regName(i.rd)}`;
    case 'ST':
      return `store ${regName(i.rs2)} to memory at ${regName(i.rs1)}+${i.imm ?? 0}`;
    case 'BEQ':
    case 'BNE':
      return `branch to PC ${i.imm ?? 0} if ${regName(i.rs1)} ${i.op === 'BEQ' ? 'equals' : 'differs from'} ${regName(i.rs2)}`;
    case 'JMP':
      return `jump to PC ${i.imm ?? 0}`;
    case 'HALT':
      return 'stop this core';
    default:
      return 'no architectural effect';
  }
}

function cachePhrase(op: InFlightOp): string {
  if (op.cacheHitL1) return 'L1D hit';
  if (op.cacheHitL3) return 'L1D miss, L3 hit';
  if (op.cacheHitL1 === false) return 'L1D miss, L3 miss — DRAM fill';
  return 'cache lookup';
}

export function stageNodeId(coreId: number, op: InFlightOp, detail = true): string {
  const p = `core-${coreId}`;
  if (!detail) return p;
  switch (op.stage) {
    case 'fetch':
      return `${p}-frontend`;
    case 'decode':
      return `${p}-decode`;
    case 'execute':
      if (op.insn.op === 'LD' || op.insn.op === 'ST') return `${p}-agu`;
      if (op.insn.op === 'BEQ' || op.insn.op === 'BNE' || op.insn.op === 'JMP') return `${p}-branch`;
      return `${p}-alu`;
    case 'memory':
      return `${p}-l1d`;
    case 'writeback':
    case 'retire':
      return `${p}-rob`;
    default:
      return p;
  }
}

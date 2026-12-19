/** WAYNE-32 instruction set. 32-bit encodings, 16 general-purpose registers. */

import { sext, u32 } from './constants.js';

export const OP = {
  NOP: 0x00,
  ADD: 0x01,
  SUB: 0x02,
  MUL: 0x03,
  DIV: 0x04,
  MOD: 0x05,
  AND: 0x06,
  OR: 0x07,
  XOR: 0x08,
  NOT: 0x09,
  SHL: 0x0a,
  SHR: 0x0b,
  ADDI: 0x0c,
  LOAD: 0x0d,
  STORE: 0x0e,
  MOV: 0x0f,
  MOVI: 0x10,
  LUI: 0x11,
  CMP: 0x12,
  TEST: 0x13,
  JMP: 0x14,
  JZ: 0x15,
  JNZ: 0x16,
  CALL: 0x17,
  RET: 0x18,
  HALT: 0x19,
  PUSH: 0x1a,
  POP: 0x1b,
  INT: 0x1c,
  IRET: 0x1d,
  SYSCALL: 0x1e,
  LOADB: 0x1f,
  STOREB: 0x20,
  JR: 0x21,
  JZR: 0x22,
  JNZR: 0x23,
  CALLR: 0x24,
  JC: 0x25,
  JNC: 0x26
};

export const OP_NAME = Object.fromEntries(Object.entries(OP).map(([k, v]) => [v, k]));

export function encodeR(op, rd = 0, rs = 0, rt = 0) {
  return u32((op << 26) | ((rd & 15) << 22) | ((rs & 15) << 18) | ((rt & 15) << 14));
}

export function encodeI(op, rd = 0, rs = 0, imm = 0) {
  return u32((op << 26) | ((rd & 15) << 22) | ((rs & 15) << 18) | (imm & 0x3ffff));
}

export function encodeJ(op, addr = 0) {
  return u32((op << 26) | (addr & 0x03ffffff));
}

export function decode(word) {
  const op = (word >>> 26) & 0x3f;
  const rd = (word >>> 22) & 0xf;
  const rs = (word >>> 18) & 0xf;
  const rt = (word >>> 14) & 0xf;
  const imm18 = sext(word & 0x3ffff, 18);
  const addr26 = word & 0x03ffffff;
  return { op, rd, rs, rt, imm18, addr26, word: u32(word) };
}

export function formatInsn(decoded) {
  const name = OP_NAME[decoded.op] || `OP${decoded.op}`;
  const r = (n) => `r${n}`;
  switch (decoded.op) {
    case OP.NOP:
    case OP.RET:
    case OP.HALT:
    case OP.IRET:
    case OP.SYSCALL:
      return name;
    case OP.NOT:
    case OP.MOV:
      return `${name} ${r(decoded.rd)}, ${r(decoded.rs)}`;
    case OP.ADD:
    case OP.SUB:
    case OP.MUL:
    case OP.DIV:
    case OP.MOD:
    case OP.AND:
    case OP.OR:
    case OP.XOR:
    case OP.SHL:
    case OP.SHR:
      return `${name} ${r(decoded.rd)}, ${r(decoded.rs)}, ${r(decoded.rt)}`;
    case OP.ADDI:
    case OP.LOAD:
    case OP.LOADB:
      return `${name} ${r(decoded.rd)}, ${r(decoded.rs)}, ${decoded.imm18}`;
    case OP.STORE:
    case OP.STOREB:
      return `${name} ${r(decoded.rd)}, ${r(decoded.rs)}, ${decoded.imm18}`;
    case OP.MOVI:
    case OP.LUI:
      return `${name} ${r(decoded.rd)}, ${decoded.imm18}`;
    case OP.CMP:
    case OP.TEST:
      return `${name} ${r(decoded.rs)}, ${r(decoded.rt)}`;
    case OP.JMP:
    case OP.JZ:
    case OP.JNZ:
    case OP.JC:
    case OP.JNC:
    case OP.CALL:
      return `${name} 0x${decoded.addr26.toString(16)}`;
    case OP.JR:
    case OP.JZR:
    case OP.JNZR:
    case OP.CALLR:
      return `${name} ${r(decoded.rs)}`;
    case OP.PUSH:
      return `${name} ${r(decoded.rs)}`;
    case OP.POP:
      return `${name} ${r(decoded.rd)}`;
    case OP.INT:
      return `${name} ${decoded.imm18}`;
    default:
      return `${name} 0x${decoded.word.toString(16)}`;
  }
}

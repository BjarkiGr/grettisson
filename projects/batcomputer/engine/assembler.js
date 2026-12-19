import { OP, encodeR, encodeI, encodeJ, formatInsn, decode } from './isa.js';

const R_OPS = new Set(['ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'AND', 'OR', 'XOR', 'SHL', 'SHR']);
const I_OPS = new Set(['ADDI', 'LOAD', 'LOADB', 'STORE', 'STOREB', 'MOVI', 'LUI', 'NOT', 'MOV', 'PUSH', 'POP', 'INT']);
const J_OPS = new Set(['JMP', 'JZ', 'JNZ', 'JC', 'JNC', 'CALL']);
const Z_OPS = new Set(['NOP', 'RET', 'HALT', 'IRET', 'SYSCALL']);
const JR_OPS = new Set(['JR', 'JZR', 'JNZR', 'CALLR']);

function reg(token) {
  const m = /^r(\d+)$/i.exec(token);
  if (!m) throw new Error(`expected register, got ${token}`);
  const n = Number(m[1]);
  if (n < 0 || n > 15) throw new Error(`register ${token} out of range`);
  return n;
}

function num(token) {
  if (/^0x[0-9a-f]+$/i.test(token)) return Number.parseInt(token.slice(2), 16);
  if (/^-?\d+$/.test(token)) return Number(token);
  return null;
}

export function assemble(source, origin = 0) {
  const lines = source.replace(/\r/g, '').split('\n');
  const labels = new Map();
  const rows = [];
  let pc = origin >>> 0;
  lines.forEach((raw, index) => {
    const line = index + 1;
    let text = raw.split(';')[0].trim();
    if (!text) return;
    const labelMatch = /^([A-Za-z_][\w]*):/.exec(text);
    if (labelMatch) {
      labels.set(labelMatch[1], pc);
      text = text.slice(labelMatch[0].length).trim();
      if (!text) return;
    }
    const pseudo = /^(?:([A-Za-z_][\w]*):\s*)?(LI|LA)\s+(r\d+)\s*,\s*(\S+)/i.exec(text);
    if (pseudo) {
      if (pseudo[1]) labels.set(pseudo[1], pc);
      rows.push({ kind: 'li', pc, rd: pseudo[3], value: pseudo[4], line, text, label: pseudo[2].toUpperCase() === 'LA' });
      pc = (pc + 8) >>> 0;
      return;
    }
    if (text.startsWith('.')) {
      const [dir, ...rest] = text.split(/\s+/);
      const arg = rest.join(' ');
      if (dir === '.org') {
        pc = num(arg) >>> 0;
        return;
      }
      if (dir === '.word') {
        rows.push({ kind: 'word', pc, value: arg, line, text });
        pc = (pc + 4) >>> 0;
        return;
      }
      if (dir === '.ascii') {
        const str = arg.replace(/^"|"$/g, '');
        rows.push({ kind: 'ascii', pc, value: str, line, text });
        pc = (pc + str.length + 1) >>> 0;
        return;
      }
      if (dir === '.align') {
        const n = num(arg) || 4;
        const pad = (n - (pc % n)) % n;
        rows.push({ kind: 'pad', pc, value: pad, line, text });
        pc = (pc + pad) >>> 0;
        return;
      }
      throw new Error(`line ${line}: unknown directive ${dir}`);
    }
    rows.push({ kind: 'insn', pc, text, line });
    pc = (pc + 4) >>> 0;
  });

  const bytes = new Uint8Array(Math.max(0, pc - origin));
  const lineMap = [];
  const listing = [];
  function putWord(at, word) {
    const off = (at - origin) >>> 0;
    bytes[off] = word & 0xff;
    bytes[off + 1] = (word >>> 8) & 0xff;
    bytes[off + 2] = (word >>> 16) & 0xff;
    bytes[off + 3] = (word >>> 24) & 0xff;
  }
  function resolve(token, line) {
    if (labels.has(token)) return labels.get(token);
    const value = num(token);
    if (value === null) throw new Error(`line ${line}: unknown label ${token}`);
    return value;
  }
  for (const row of rows) {
    if (row.kind === 'pad') continue;
    if (row.kind === 'li') {
      const value = row.label ? resolve(row.value, row.line) : resolve(row.value, row.line);
      const high = (value >>> 14) & 0x3ffff;
      const low = value & 0x3fff;
      const rd = reg(row.rd);
      const lui = encodeI(OP.LUI, rd, 0, high > 0x1ffff ? high - 0x40000 : high);
      const addi = encodeI(OP.ADDI, rd, rd, low);
      putWord(row.pc, lui >>> 0);
      putWord(row.pc + 4, addi >>> 0);
      lineMap.push({ start: row.pc, end: row.pc + 8, line: row.line, source: row.text });
      listing.push({ pc: row.pc, word: lui >>> 0, text: formatInsn(decode(lui)), source: row.text, line: row.line });
      listing.push({ pc: row.pc + 4, word: addi >>> 0, text: formatInsn(decode(addi)), source: row.text, line: row.line });
      continue;
    }
    if (row.kind === 'word') {
      const word = resolve(row.value, row.line) >>> 0;
      putWord(row.pc, word);
      listing.push({ pc: row.pc, word, text: row.text, line: row.line });
      continue;
    }
    if (row.kind === 'ascii') {
      let at = row.pc;
      for (const ch of row.value) {
        const off = at - origin;
        bytes[off] = ch.charCodeAt(0) & 0xff;
        at += 1;
      }
      bytes[at - origin] = 0;
      continue;
    }
    const parts = row.text.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    const opName = parts[0].toUpperCase();
    const op = OP[opName];
    if (op === undefined) throw new Error(`line ${row.line}: unknown instruction ${parts[0]}`);
    let word = 0;
    if (Z_OPS.has(opName)) word = encodeR(op);
    else if (opName === 'CMP' || opName === 'TEST') word = encodeR(op, 0, reg(parts[1]), reg(parts[2]));
    else if (R_OPS.has(opName)) word = encodeR(op, reg(parts[1]), reg(parts[2]), reg(parts[3]));
    else if (JR_OPS.has(opName)) word = encodeR(op, 0, reg(parts[1]), 0);
    else if (opName === 'NOT' || opName === 'MOV') word = encodeR(op, reg(parts[1]), reg(parts[2]), 0);
    else if (opName === 'PUSH') word = encodeR(op, 0, reg(parts[1]), 0);
    else if (opName === 'POP') word = encodeR(op, reg(parts[1]), 0, 0);
    else if (opName === 'MOVI' || opName === 'LUI' || opName === 'INT') {
      word = encodeI(op, reg(parts[1]), 0, resolve(parts[2], row.line));
    } else if (opName === 'ADDI' || opName === 'LOAD' || opName === 'LOADB') {
      word = encodeI(op, reg(parts[1]), reg(parts[2]), resolve(parts[3], row.line));
    } else if (opName === 'STORE' || opName === 'STOREB') {
      word = encodeI(op, reg(parts[1]), reg(parts[2]), resolve(parts[3], row.line));
    } else if (J_OPS.has(opName)) {
      word = encodeJ(op, resolve(parts[1], row.line));
    } else {
      throw new Error(`line ${row.line}: cannot encode ${opName}`);
    }
    putWord(row.pc, word >>> 0);
    lineMap.push({ start: row.pc, end: row.pc + 4, line: row.line, source: row.text });
    listing.push({ pc: row.pc, word: word >>> 0, text: formatInsn(decode(word)), source: row.text, line: row.line });
  }
  return { bytes, labels, lineMap, listing, origin };
}

export function disassemble(bytes, origin = 0) {
  const out = [];
  for (let i = 0; i + 3 < bytes.length; i += 4) {
    const word = (bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)) >>> 0;
    out.push({ pc: (origin + i) >>> 0, word, text: formatInsn(decode(word)) });
  }
  return out;
}

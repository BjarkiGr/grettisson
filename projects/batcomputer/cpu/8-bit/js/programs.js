import { OPS } from './sim.js';

export const PROGRAMS = {
  add: {
    name: 'Addition: 5 + 3',
    blurb: 'Load 5, keep a copy, load 3 into B, add, and show 8. Binary: 00000101 + 00000011 = 00001000.',
    source: `LDI 5
STA 64
LDI 3
LDB 64
ADD
OUT
HLT`
  },
  countdown: {
    name: 'Countdown from 10',
    blurb: 'Subtract 1 until the zero flag ends the loop. Each output is the current count.',
    source: `LDI 10
STA 81
LDI 1
STA 80
LOOP:
LDA 81
OUT
JZ DONE
LDB 80
SUB
STA 81
JMP LOOP
DONE:
HLT`
  },
  multiply: {
    name: 'Multiply 6 × 4',
    blurb: 'There is no multiply instruction. Add 6 four times and count the loop down to zero.',
    source: `LDI 0
STA 90
LDI 4
STA 91
LOOP:
LDA 90
LDB 92
ADD
STA 90
LDA 91
LDB 80
SUB
STA 91
JZ DONE
JMP LOOP
DONE:
LDA 90
OUT
HLT`
  },
  memory: {
    name: 'Store and retrieve',
    blurb: 'Write 42 and 17 to RAM, then read them back to the output.',
    source: `LDI 42
STA 70
LDI 17
STA 71
LDA 70
OUT
LDA 71
OUT
HLT`
  },
  compare: {
    name: 'Compare 9 and 4',
    blurb: 'Subtract 4 from 9. Carry means the first number was smaller. The output is the larger value.',
    source: `LDI 9
STA 101
LDI 4
STA 100
LDA 101
LDB 100
SUB
JC LESS
JZ SAME
LDA 101
OUT
HLT
LESS:
LDA 100
OUT
HLT
SAME:
LDI 0
OUT
HLT`
  }
};

const NAMES = {
  NOP: OPS.NOP, LDA: OPS.LDA, LDB: OPS.LDB, ADD: OPS.ADD, SUB: OPS.SUB,
  STA: OPS.STA, LDI: OPS.LDI, JMP: OPS.JMP, JZ: OPS.JZ, JC: OPS.JC,
  OUT: OPS.OUT, HLT: OPS.HLT
};

export function assemble(source) {
  const lines = source.split('\n').map((l) => l.replace(/;.*/, '').replace(/\/\/.*/, '').trim()).filter(Boolean);
  const labels = {};
  const items = [];
  let pc = 0;
  for (const line of lines) {
    if (line.endsWith(':')) {
      labels[line.slice(0, -1).toUpperCase()] = pc;
      continue;
    }
    const [name, arg] = line.split(/\s+/);
    const op = NAMES[name.toUpperCase()];
    if (op === undefined) throw new Error(`Unknown instruction ${name}`);
    items.push({ op, arg, line });
    pc += arg === undefined ? 1 : 2;
  }
  const bytes = [];
  const listing = [];
  pc = 0;
  for (const item of items) {
    bytes.push(item.op);
    listing.push({ addr: pc, text: item.line });
    pc += 1;
    if (item.arg !== undefined) {
      const key = String(item.arg).toUpperCase();
      const value = Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : Number(item.arg);
      if (!Number.isFinite(value)) throw new Error(`Bad operand ${item.arg}`);
      bytes.push(value & 0xff);
      pc += 1;
    }
  }
  const image = new Uint8Array(256);
  bytes.forEach((b, i) => { image[i] = b; });
  image[80] = 1;
  image[92] = 6;
  return { bytes: Array.from(image), listing, length: bytes.length };
}

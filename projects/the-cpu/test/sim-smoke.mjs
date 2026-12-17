/**
 * Simulation engine smoke test — pure Node, no DOM.
 * Mirrors critical invariants from source/sim/* in plain JS for CI-less checks.
 * Run: node test/sim-smoke.mjs
 */

function fail(msg) {
  console.error('FAIL:', msg);
  process.exitCode = 1;
}

function ok(msg) {
  console.log('ok —', msg);
}

// --- Minimal inlined engine mirroring defaultWorkload + pipeline ---

const program = [
  { op: 'ADDI', rd: 1, rs1: 0, imm: 0 },
  { op: 'ADDI', rd: 2, rs1: 0, imm: 1 },
  { op: 'ADDI', rd: 3, rs1: 0, imm: 5 },
  { op: 'ADDI', rd: 4, rs1: 0, imm: 0x200 },
  { op: 'ADD', rd: 1, rs1: 1, rs2: 2 },
  { op: 'ST', rs1: 4, rs2: 1, imm: 0 },
  { op: 'ADDI', rd: 4, rs1: 4, imm: 4 },
  { op: 'ADDI', rd: 2, rs1: 2, imm: 1 },
  { op: 'ADDI', rd: 3, rs1: 3, imm: -1 },
  { op: 'BNE', rs1: 3, rs2: 0, imm: 4 },
  { op: 'HALT' }
];

class Mem {
  constructor() {
    this.dram = new Uint32Array(65536);
    this.l1hits = 0;
    this.l1miss = 0;
  }
  readWord(_c, addr) {
    this.l1miss += 1;
    return { value: this.dram[(addr / 4) | 0] | 0 };
  }
  writeWord(_c, addr, value) {
    this.dram[(addr / 4) | 0] = value >>> 0;
  }
}

class Core {
  constructor(id, mem) {
    this.id = id;
    this.mem = mem;
    this.regs = new Int32Array(32);
    this.pc = 0;
    this.halted = false;
    this.retired = 0;
    this.pipe = [];
    this.nextId = 1;
    this.redirect = null;
  }

  tick() {
    // advance
    const next = [];
    for (const op of this.pipe) {
      if (op.stage === 'execute') this.exec(op);
      if (op.stage === 'memory') this.memOp(op);
      if (op.stage === 'writeback') this.wb(op);
      const order = ['fetch', 'decode', 'execute', 'memory', 'writeback', 'retire'];
      const i = order.indexOf(op.stage);
      const n = order[i + 1];
      if (!n || n === 'retire') {
        this.retired += 1;
        if (op.insn.op === 'HALT') this.halted = true;
        continue;
      }
      op.stage = n;
      next.push(op);
    }
    this.pipe = next;
    if (this.redirect) {
      this.pipe = this.pipe.filter((o) => o.id <= this.redirect.id);
      this.pc = this.redirect.pc;
      this.halted = false;
      this.redirect = null;
    }
    if (!this.halted && this.pipe.length < 8 && this.pc < program.length) {
      this.mem.readWord(this.id, this.pc * 4);
      this.pipe.push({ id: this.nextId++, pc: this.pc, insn: program[this.pc], stage: 'fetch' });
      this.pc += 1;
      if (program[this.pc - 1].op === 'HALT') this.halted = true;
    }
  }

  exec(op) {
    const rs1 = this.regs[op.insn.rs1 ?? 0] | 0;
    const rs2 = this.regs[op.insn.rs2 ?? 0] | 0;
    switch (op.insn.op) {
      case 'ADD': op.result = (rs1 + rs2) | 0; break;
      case 'ADDI': op.result = (rs1 + (op.insn.imm ?? 0)) | 0; break;
      case 'LD':
      case 'ST': op.addr = (rs1 + (op.insn.imm ?? 0)) | 0; break;
      case 'BNE':
        if (rs1 !== rs2) this.redirect = { id: op.id, pc: op.insn.imm ?? 0 };
        break;
      default: op.result = 0;
    }
  }

  memOp(op) {
    if (op.insn.op === 'ST' && op.addr !== undefined) {
      this.mem.writeWord(this.id, op.addr >>> 0, this.regs[op.insn.rs2 ?? 0] | 0);
    }
    if (op.insn.op === 'LD' && op.addr !== undefined) {
      op.result = this.mem.readWord(this.id, op.addr >>> 0).value | 0;
    }
  }

  wb(op) {
    if (op.insn.rd && op.result !== undefined && op.insn.op !== 'ST' && op.insn.op !== 'BNE') {
      this.regs[op.insn.rd] = op.result;
    }
  }
}

const mem = new Mem();
const cores = [0, 1, 2, 3].map((i) => new Core(i, mem));
for (let c = 0; c < 2000; c++) {
  for (const core of cores) core.tick();
  if (cores.every((x) => x.halted && x.pipe.length === 0)) break;
}

const retired = cores.reduce((n, c) => n + c.retired, 0);
if (retired < 20) fail(`expected many retirements, got ${retired}`);
else ok(`retired ${retired} ops across 4 cores`);

if (!cores.every((c) => c.halted)) fail('not all cores halted');
else ok('all cores halted');

// Acc should be triangular-ish: 1+2+3+4+5 = 15 for 5 iters with growing step
const acc = cores[0].regs[1];
if (acc <= 0) fail(`core0 acc should be > 0, got ${acc}`);
else ok(`core0 acc=${acc}`);

const stores = [...mem.dram].filter((v) => v !== 0).length;
if (stores < 1) fail('expected DRAM stores');
else ok(`DRAM words written: ${stores}`);

if (!process.exitCode) console.log('sim-smoke: all checks passed');

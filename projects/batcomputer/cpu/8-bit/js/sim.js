/** 8-bit teaching CPU. Two-byte instructions where an operand is needed. */

export const OPS = {
  NOP: 0x00,
  LDA: 0x10,
  LDB: 0x11,
  ADD: 0x20,
  SUB: 0x21,
  STA: 0x30,
  LDI: 0x50,
  JMP: 0x60,
  JZ: 0x70,
  JC: 0x71,
  OUT: 0xe0,
  HLT: 0xf0
};

export const OP_NAME = {
  0x00: 'NOP',
  0x10: 'LDA',
  0x11: 'LDB',
  0x20: 'ADD',
  0x21: 'SUB',
  0x30: 'STA',
  0x50: 'LDI',
  0x60: 'JMP',
  0x70: 'JZ',
  0x71: 'JC',
  0xe0: 'OUT',
  0xf0: 'HLT'
};

export const BIT_COLORS = ['#2f6fdb', '#2f6fdb', '#2f6fdb', '#2f6fdb', '#2f6fdb', '#2f6fdb', '#2f6fdb', '#2f6fdb'];

export function opName(op) {
  return OP_NAME[op] || '???';
}

export function hex(n, width = 2) {
  return (n & 0xff).toString(16).toUpperCase().padStart(width, '0');
}

export function bits(n, width = 8) {
  const out = [];
  for (let i = width - 1; i >= 0; i--) out.push((n >> i) & 1);
  return out;
}

export function bin(n, width = 8) {
  return bits(n, width).join('');
}

function emptySignals() {
  return {
    HLT: false, MI: false, RI: false, RO: false, IO: false, II: false,
    AI: false, AO: false, BI: false, BO: false, OI: false, CE: false,
    CO: false, J: false, FI: false, EO: false, SU: false
  };
}

export function createCpu(image) {
  const ram = new Uint8Array(256);
  const bytes = image || assembleDefault();
  bytes.forEach((b, i) => {
    if (i < 256) ram[i] = b & 0xff;
  });
  return {
    pc: 0, mar: 0, ram, ir: 0, operand: 0, a: 0, b: 0, mdr: 0, out: 0,
    carry: false, zero: false, step: 0, halted: false, cycles: 0,
    bus: 0, addrBus: 0, busFrom: null, signals: emptySignals(), active: [],
    explain: 'Reset. The program counter is 0.',
    lastWrite: null, phase: 'fetch', input: 0,
    history: {}
  };
}

function assembleDefault() {
  // 5 + 3
  return [OPS.LDI, 5, OPS.STA, 0x40, OPS.LDI, 3, OPS.LDB, 0x40, OPS.ADD, OPS.OUT, OPS.HLT];
}

export function needsOperand(op) {
  return op === OPS.LDA || op === OPS.LDB || op === OPS.STA || op === OPS.LDI || op === OPS.JMP || op === OPS.JZ || op === OPS.JC;
}

export function decode(ir) {
  return { op: ir & 0xf0, arg: ir };
}

export function stepCpu(cpu) {
  if (cpu.halted) {
    cpu.signals = emptySignals();
    cpu.signals.HLT = true;
    cpu.explain = 'Halted. Reset to run again.';
    cpu.active = ['control'];
    cpu.phase = 'halt';
    return cpu;
  }

  const sig = emptySignals();
  const t = cpu.step;
  cpu.lastWrite = null;

  if (t === 0) {
    sig.CO = true; sig.MI = true;
    cpu.mar = cpu.pc;
    cpu.addrBus = cpu.pc;
    cpu.bus = cpu.pc;
    cpu.busFrom = 'pc';
    cpu.mdr = cpu.ram[cpu.mar];
    cpu.phase = 'fetch';
    cpu.explain = `Fetch — PC ${cpu.pc} goes onto the address bus. MAR latches it.`;
    cpu.active = ['pc', 'mar', 'ram', 'control'];
    note(cpu, 'mar', cpu.explain);
    cpu.step = 1;
  } else if (t === 1) {
    sig.RO = true; sig.II = true; sig.CE = true;
    cpu.mdr = cpu.ram[cpu.mar];
    cpu.ir = cpu.mdr;
    cpu.bus = cpu.mdr;
    cpu.busFrom = 'ram';
    cpu.pc = (cpu.pc + 1) & 0xff;
    cpu.phase = 'fetch';
    cpu.explain = `Fetch — RAM returns opcode ${opName(cpu.ir)} (0x${hex(cpu.ir)}). IR latches it and PC advances to ${cpu.pc}.`;
    cpu.active = ['ram', 'ir', 'pc', 'bus', 'control'];
    note(cpu, 'ir', cpu.explain);
    cpu.step = needsOperand(cpu.ir) ? 2 : 4;
  } else if (t === 2) {
    sig.CO = true; sig.MI = true;
    cpu.mar = cpu.pc;
    cpu.addrBus = cpu.pc;
    cpu.phase = 'fetch';
    cpu.explain = `Fetch operand — PC ${cpu.pc} addresses the operand byte.`;
    cpu.active = ['pc', 'mar', 'control'];
    cpu.step = 3;
  } else if (t === 3) {
    sig.RO = true; sig.CE = true;
    cpu.mdr = cpu.ram[cpu.mar];
    cpu.operand = cpu.mdr;
    cpu.bus = cpu.mdr;
    cpu.busFrom = 'ram';
    cpu.pc = (cpu.pc + 1) & 0xff;
    cpu.phase = 'decode';
    cpu.explain = `Decode — operand ${cpu.operand} (0x${hex(cpu.operand)}) is ready. PC is now ${cpu.pc}.`;
    cpu.active = ['ram', 'ir', 'control', 'bus'];
    cpu.step = 4;
  } else if (t === 4) {
    cpu.phase = 'decode';
    cpu.explain = `Decode — control reads ${opName(cpu.ir)}${needsOperand(cpu.ir) ? ' ' + cpu.operand : ''}.`;
    cpu.active = ['ir', 'control'];
    cpu.busFrom = null;
    cpu.step = 5;
  } else {
    execute(cpu, sig);
  }

  cpu.signals = sig.HLT || sig.CO || sig.RO || sig.AI || sig.EO || sig.AO || cpu.step !== 0 ? { ...cpu.signals, ...sig } : sig;
  cpu.signals = { ...emptySignals(), ...sig };
  cpu.cycles += 1;
  return cpu;
}

function execute(cpu, sig) {
  const op = cpu.ir;
  const arg = cpu.operand;
  cpu.phase = 'execute';

  if (op === OPS.NOP) {
    cpu.explain = 'Execute — NOP does nothing.';
    cpu.active = ['control'];
    cpu.step = 0;
    return;
  }
  if (op === OPS.LDI) {
    sig.AI = true;
    cpu.a = arg;
    cpu.bus = arg;
    cpu.busFrom = 'ir';
    setFlags(cpu, cpu.a, false);
    cpu.explain = `Execute — LDI loads ${arg} into A. Binary ${bin(cpu.a)}.`;
    cpu.active = ['ir', 'a', 'bus', 'flags', 'control'];
    note(cpu, 'a', cpu.explain);
    cpu.phase = 'store';
    cpu.step = 0;
    return;
  }
  if (op === OPS.LDA || op === OPS.LDB || op === OPS.STA) {
    if (cpu.step === 5) {
      sig.MI = true;
      cpu.mar = arg;
      cpu.addrBus = arg;
      cpu.explain = `Execute — address ${arg} goes to MAR.`;
      cpu.active = ['ir', 'mar', 'control'];
      cpu.step = 6;
      return;
    }
    if (op === OPS.STA) {
      sig.AO = true; sig.RI = true;
      cpu.ram[cpu.mar] = cpu.a;
      cpu.mdr = cpu.a;
      cpu.bus = cpu.a;
      cpu.busFrom = 'a';
      cpu.explain = `Store — A (${cpu.a}) is written to RAM[${cpu.mar}].`;
      cpu.active = ['a', 'ram', 'bus', 'mar', 'control'];
      note(cpu, 'ram', cpu.explain);
    } else {
      sig.RO = true;
      cpu.mdr = cpu.ram[cpu.mar];
      cpu.bus = cpu.mdr;
      cpu.busFrom = 'ram';
      if (op === OPS.LDA) {
        sig.AI = true;
        cpu.a = cpu.mdr;
        setFlags(cpu, cpu.a, cpu.carry);
        note(cpu, 'a', `LDA loaded ${cpu.a} from RAM[${cpu.mar}].`);
      } else {
        sig.BI = true;
        cpu.b = cpu.mdr;
        note(cpu, 'b', `LDB loaded ${cpu.b} from RAM[${cpu.mar}].`);
      }
      cpu.explain = `Execute — RAM[${cpu.mar}] holds ${cpu.mdr}. ${op === OPS.LDA ? 'A' : 'B'} latches it. Binary ${bin(cpu.mdr)}.`;
      cpu.active = ['ram', op === OPS.LDA ? 'a' : 'b', 'bus', 'mar', 'control'];
    }
    cpu.phase = 'store';
    cpu.step = 0;
    return;
  }
  if (op === OPS.ADD || op === OPS.SUB) {
    sig.EO = true; sig.AI = true; sig.FI = true; sig.SU = op === OPS.SUB;
    const raw = op === OPS.SUB ? cpu.a - cpu.b : cpu.a + cpu.b;
    const value = raw & 0xff;
    const carry = op === OPS.SUB ? cpu.a < cpu.b : raw > 255;
    cpu.explain = `Execute — ALU ${op === OPS.SUB ? 'subtracts' : 'adds'} A=${cpu.a} (${bin(cpu.a)}) and B=${cpu.b} (${bin(cpu.b)}). Result ${value} (${bin(value)}).` +
      (carry ? ' Carry/borrow is set because the 8-bit result wrapped.' : ' Carry is clear.') +
      (value === 0 ? ' Zero flag is set.' : '');
    cpu.a = value;
    setFlags(cpu, value, carry);
    cpu.bus = value;
    cpu.busFrom = 'alu';
    cpu.active = ['alu', 'a', 'b', 'flags', 'bus', 'control'];
    note(cpu, 'a', cpu.explain);
    cpu.phase = 'store';
    cpu.step = 0;
    return;
  }
  if (op === OPS.JMP || op === OPS.JZ || op === OPS.JC) {
    const take = op === OPS.JMP || (op === OPS.JZ && cpu.zero) || (op === OPS.JC && cpu.carry);
    if (take) {
      sig.J = true;
      cpu.pc = arg;
      cpu.explain = `Execute — ${opName(op)} sets PC to ${arg}.`;
      note(cpu, 'pc', cpu.explain);
    } else {
      cpu.explain = `Execute — ${opName(op)} skipped. PC stays ${cpu.pc}.`;
    }
    cpu.active = ['control', 'pc', 'flags', 'ir'];
    cpu.step = 0;
    return;
  }
  if (op === OPS.OUT) {
    sig.AO = true; sig.OI = true;
    cpu.out = cpu.a;
    cpu.bus = cpu.a;
    cpu.busFrom = 'a';
    cpu.explain = `Store — output register latches A = ${cpu.a} (${bin(cpu.a)}).`;
    cpu.active = ['a', 'output', 'bus', 'control'];
    note(cpu, 'out', cpu.explain);
    cpu.phase = 'store';
    cpu.step = 0;
    return;
  }
  if (op === OPS.HLT) {
    sig.HLT = true;
    cpu.halted = true;
    cpu.explain = 'Execute — HLT stops the clock.';
    cpu.active = ['control'];
    cpu.phase = 'halt';
    cpu.step = 0;
    return;
  }
  cpu.explain = `Unknown opcode 0x${hex(op)}.`;
  cpu.step = 0;
}

function setFlags(cpu, value, carry) {
  cpu.zero = (value & 0xff) === 0;
  cpu.carry = !!carry;
}

function note(cpu, key, text) {
  cpu.history[key] = text;
  cpu.lastWrite = key;
}

export function snapshot(cpu) {
  return {
    pc: cpu.pc, mar: cpu.mar, ram: Array.from(cpu.ram), ir: cpu.ir, operand: cpu.operand,
    a: cpu.a, b: cpu.b, mdr: cpu.mdr, out: cpu.out, carry: cpu.carry, zero: cpu.zero,
    step: cpu.step, phase: cpu.phase, halted: cpu.halted, cycles: cpu.cycles,
    bus: cpu.bus, addrBus: cpu.addrBus, busFrom: cpu.busFrom, signals: { ...cpu.signals },
    active: cpu.active.slice(), explain: cpu.explain, op: cpu.ir, arg: cpu.operand,
    opName: cpu.cycles ? opName(cpu.ir) : '—', alu: (cpu.signals.SU ? cpu.a - cpu.b : cpu.a + cpu.b) & 0xff,
    aluCarry: false, lastWrite: cpu.lastWrite, history: { ...cpu.history }, input: cpu.input
  };
}

export function adderBit(cpu, bit) {
  const su = cpu.signals.SU ? 1 : 0;
  let carry = su;
  let sum = 0;
  let a = 0;
  let b = 0;
  for (let i = 0; i <= bit; i++) {
    a = (cpu.a >> i) & 1;
    b = ((cpu.b >> i) & 1) ^ su;
    const axb = a ^ b;
    sum = axb ^ carry;
    carry = (a & b) | (carry & axb);
  }
  let cin = su;
  for (let i = 0; i < bit; i++) {
    const aa = (cpu.a >> i) & 1;
    const bb = ((cpu.b >> i) & 1) ^ su;
    cin = (aa & bb) | (cin & (aa ^ bb));
  }
  return { a: (cpu.a >> bit) & 1, bRaw: (cpu.b >> bit) & 1, b, cin, sum, cout: carry, su };
}

export function loadInput(cpu, value, where, addr = 0x40) {
  const v = value & 0xff;
  cpu.input = v;
  if (where === 'b') {
    cpu.b = v;
    note(cpu, 'b', `Switches loaded ${v} into B.`);
  } else if (where === 'ram') {
    cpu.ram[addr & 0xff] = v;
    note(cpu, 'ram', `Switches stored ${v} at RAM[${addr}].`);
  } else {
    cpu.a = v;
    note(cpu, 'a', `Switches loaded ${v} into A.`);
  }
}

/** 8-bit teaching CPU. Simulation only — no drawing. */

export const OPS = {
  NOP: 0x0,
  LDA: 0x1,
  ADD: 0x2,
  SUB: 0x3,
  STA: 0x4,
  LDI: 0x5,
  JMP: 0x6,
  JZ: 0x7,
  JC: 0x8,
  OUT: 0xe,
  HLT: 0xf
};

export const OP_NAME = {
  0x0: 'NOP',
  0x1: 'LDA',
  0x2: 'ADD',
  0x3: 'SUB',
  0x4: 'STA',
  0x5: 'LDI',
  0x6: 'JMP',
  0x7: 'JZ',
  0x8: 'JC',
  0xe: 'OUT',
  0xf: 'HLT'
};

export const BIT_COLORS = [
  '#8d5a2b',
  '#c0392b',
  '#e67e22',
  '#d4a017',
  '#1e8a4c',
  '#2471a3',
  '#7d3c98',
  '#5d6d7e'
];

/** Low nibble is a 4-bit address, or a 4-bit immediate for LDI. */
export const DEMO = [
  0x1e, // LDA 14
  0x2f, // ADD 15
  0xe0, // OUT
  0x3e, // SUB 14
  0xe0, // OUT
  0x60, // JMP 0
  0x00,
  0x00,
  0x00,
  0x00,
  0x00,
  0x00,
  0x00,
  0x00,
  12,
  9
];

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

function emptySignals() {
  return {
    HLT: false,
    MI: false,
    RI: false,
    RO: false,
    IO: false,
    II: false,
    AI: false,
    AO: false,
    BI: false,
    OI: false,
    CE: false,
    CO: false,
    J: false,
    FI: false,
    EO: false,
    SU: false
  };
}

export function createCpu(program = DEMO) {
  const ram = new Uint8Array(16);
  for (let i = 0; i < 16; i++) ram[i] = program[i] ?? 0;
  return {
    pc: 0,
    mar: 0,
    ram,
    ir: 0,
    a: 0,
    b: 0,
    out: 0,
    carry: false,
    zero: false,
    step: 0,
    halted: false,
    cycles: 0,
    bus: 0,
    busFrom: null,
    signals: emptySignals(),
    active: [],
    explain: 'Reset. The program counter is 0. Press play, or step one clock at a time.',
    lastWrite: null
  };
}

export function decode(ir) {
  return { op: (ir >> 4) & 0xf, arg: ir & 0xf };
}

function aluResult(cpu) {
  const rhs = cpu.signals.SU ? (~cpu.b & 0xff) : cpu.b;
  const sum = cpu.a + rhs + (cpu.signals.SU ? 1 : 0);
  return { value: sum & 0xff, carry: sum > 0xff };
}

function drive(cpu, from, value, text, active) {
  cpu.bus = value & 0xff;
  cpu.busFrom = from;
  cpu.explain = text;
  cpu.active = active;
}

function idleBus(cpu, text, active) {
  cpu.bus = 0;
  cpu.busFrom = null;
  cpu.explain = text;
  cpu.active = active;
}

/** Advance one microstep. Returns the same cpu object. */
export function stepCpu(cpu) {
  if (cpu.halted) {
    cpu.signals = emptySignals();
    cpu.signals.HLT = true;
    idleBus(cpu, 'Halted. The clock is ignored until reset.', ['control']);
    return cpu;
  }

  const { op, arg } = decode(cpu.ir);
  const name = opName(op);
  const t = cpu.step;
  const sig = emptySignals();
  cpu.lastWrite = null;

  if (t === 0) {
    sig.CO = true;
    sig.MI = true;
    drive(
      cpu,
      'pc',
      cpu.pc,
      `T0 fetch — program counter puts address ${cpu.pc} on the bus. MAR latches it.`,
      ['pc', 'mar', 'bus', 'control']
    );
    cpu.mar = cpu.pc & 0xf;
    cpu.lastWrite = 'mar';
  } else if (t === 1) {
    sig.RO = true;
    sig.II = true;
    sig.CE = true;
    const word = cpu.ram[cpu.mar];
    drive(
      cpu,
      'ram',
      word,
      `T1 fetch — RAM reads address ${cpu.mar} and puts ${hex(word)} on the bus. The instruction register latches it, and the program counter increments to ${(cpu.pc + 1) & 0xf}.`,
      ['ram', 'ir', 'pc', 'bus', 'control', 'mar']
    );
    cpu.ir = word;
    cpu.pc = (cpu.pc + 1) & 0xf;
    cpu.lastWrite = 'ir';
  } else if (t === 2) {
    idleBus(
      cpu,
      `T2 decode — control reads ${name}${needsArg(op) ? ' ' + arg : ''} from the instruction register and chooses the next steps. The bus is idle.`,
      ['ir', 'control']
    );
  } else {
    runExecute(cpu, sig, op, arg, name, t);
  }

  cpu.signals = sig;
  cpu.step = (cpu.step + 1) % 6;
  cpu.cycles += 1;
  return cpu;
}

function needsArg(op) {
  return op === OPS.LDA || op === OPS.ADD || op === OPS.SUB || op === OPS.STA || op === OPS.LDI || op === OPS.JMP || op === OPS.JZ || op === OPS.JC;
}

function runExecute(cpu, sig, op, arg, name, t) {
  if (op === OPS.NOP || t > 3 && (op === OPS.LDI || op === OPS.JMP || op === OPS.JZ || op === OPS.JC || op === OPS.OUT || op === OPS.HLT)) {
    idleBus(cpu, `T${t} — ${name} is finished. Nothing else moves until the next fetch.`, ['control']);
    return;
  }
  if ((op === OPS.LDA || op === OPS.ADD || op === OPS.SUB || op === OPS.STA) && t > 5) {
    idleBus(cpu, `T${t} — ${name} is finished.`, ['control']);
    return;
  }

  if (t === 3 && (op === OPS.LDA || op === OPS.ADD || op === OPS.SUB || op === OPS.STA || op === OPS.JMP || op === OPS.JZ || op === OPS.JC)) {
    if (op === OPS.JZ && !cpu.zero) {
      idleBus(cpu, `T3 — JZ ${arg} skipped. The zero flag is clear, so the program counter stays ${cpu.pc}.`, ['control', 'flags', 'ir']);
      return;
    }
    if (op === OPS.JC && !cpu.carry) {
      idleBus(cpu, `T3 — JC ${arg} skipped. The carry flag is clear, so the program counter stays ${cpu.pc}.`, ['control', 'flags', 'ir']);
      return;
    }
    sig.IO = true;
    if (op === OPS.JMP || op === OPS.JZ || op === OPS.JC) {
      sig.J = true;
      drive(cpu, 'ir', arg, `T3 — ${name} puts address ${arg} on the bus. The program counter loads it.`, ['ir', 'pc', 'bus', 'control']);
      cpu.pc = arg;
      cpu.lastWrite = 'pc';
    } else {
      sig.MI = true;
      drive(cpu, 'ir', arg, `T3 — ${name} puts address ${arg} on the bus. MAR latches that address.`, ['ir', 'mar', 'bus', 'control']);
      cpu.mar = arg;
      cpu.lastWrite = 'mar';
    }
    return;
  }

  if (t === 3 && op === OPS.LDI) {
    sig.IO = true;
    sig.AI = true;
    drive(cpu, 'ir', arg, `T3 — LDI puts the immediate value ${arg} on the bus. Register A latches it.`, ['ir', 'a', 'bus', 'control']);
    cpu.a = arg;
    cpu.zero = cpu.a === 0;
    cpu.lastWrite = 'a';
    return;
  }

  if (t === 3 && op === OPS.OUT) {
    sig.AO = true;
    sig.OI = true;
    drive(cpu, 'a', cpu.a, `T3 — OUT copies register A (${cpu.a}) onto the bus. The output register latches it.`, ['a', 'output', 'bus', 'control']);
    cpu.out = cpu.a;
    cpu.lastWrite = 'out';
    return;
  }

  if (t === 3 && op === OPS.HLT) {
    sig.HLT = true;
    cpu.halted = true;
    idleBus(cpu, 'T3 — HLT stops the clock. Reset to run the program again.', ['control']);
    return;
  }

  if (t === 4 && op === OPS.LDA) {
    sig.RO = true;
    sig.AI = true;
    const word = cpu.ram[cpu.mar];
    drive(cpu, 'ram', word, `T4 — RAM reads address ${cpu.mar} (${word}) onto the bus. Register A latches it.`, ['ram', 'a', 'bus', 'control', 'mar']);
    cpu.a = word;
    cpu.zero = cpu.a === 0;
    cpu.lastWrite = 'a';
    return;
  }

  if (t === 4 && (op === OPS.ADD || op === OPS.SUB)) {
    sig.RO = true;
    sig.BI = true;
    const word = cpu.ram[cpu.mar];
    drive(cpu, 'ram', word, `T4 — RAM reads address ${cpu.mar} (${word}) onto the bus. Register B latches the second operand.`, ['ram', 'b', 'bus', 'control', 'mar']);
    cpu.b = word;
    cpu.lastWrite = 'b';
    return;
  }

  if (t === 4 && op === OPS.STA) {
    sig.AO = true;
    sig.RI = true;
    drive(cpu, 'a', cpu.a, `T4 — register A puts ${cpu.a} on the bus. RAM writes that byte to address ${cpu.mar}.`, ['a', 'ram', 'bus', 'control', 'mar']);
    cpu.ram[cpu.mar] = cpu.a;
    cpu.lastWrite = 'ram';
    return;
  }

  if (t === 5 && (op === OPS.ADD || op === OPS.SUB)) {
    sig.EO = true;
    sig.AI = true;
    sig.FI = true;
    sig.SU = op === OPS.SUB;
    const { value, carry } = aluResult({ ...cpu, signals: sig });
    const verb = op === OPS.SUB ? 'subtracts' : 'adds';
    drive(
      cpu,
      'alu',
      value,
      `T5 — the ALU ${verb} A=${cpu.a} and B=${cpu.b}. Result ${value} goes on the bus. Register A latches it. Carry ${carry ? 'set' : 'clear'}, zero ${value === 0 ? 'set' : 'clear'}.`,
      ['alu', 'a', 'b', 'flags', 'bus', 'control']
    );
    cpu.a = value;
    cpu.carry = carry;
    cpu.zero = value === 0;
    cpu.lastWrite = 'a';
    return;
  }

  if (t === 4 || t === 5) {
    idleBus(cpu, `T${t} — ${name} needs no further bus transfer.`, ['control']);
    return;
  }

  idleBus(cpu, `T${t} — waiting.`, ['control']);
}

export function snapshot(cpu) {
  const { op, arg } = decode(cpu.ir);
  const alu = aluResult(cpu);
  return {
    pc: cpu.pc,
    mar: cpu.mar,
    ram: Array.from(cpu.ram),
    ir: cpu.ir,
    a: cpu.a,
    b: cpu.b,
    out: cpu.out,
    carry: cpu.carry,
    zero: cpu.zero,
    step: cpu.cycles === 0 ? -1 : cpu.step === 0 ? 5 : cpu.step - 1,
    nextStep: cpu.step,
    halted: cpu.halted,
    cycles: cpu.cycles,
    bus: cpu.bus,
    busFrom: cpu.busFrom,
    signals: { ...cpu.signals },
    active: cpu.active.slice(),
    explain: cpu.explain,
    op,
    arg,
    opName: cpu.cycles === 0 ? '—' : opName(op),
    alu: alu.value,
    aluCarry: alu.carry,
    lastWrite: cpu.lastWrite
  };
}

/** Combinational view of one full-adder bit, using the live A and B registers. */
export function adderBit(cpu, bit) {
  const su = cpu.signals.SU ? 1 : 0;
  let carry = su;
  let a = 0;
  let b = 0;
  let sum = 0;
  for (let i = 0; i <= bit; i++) {
    a = (cpu.a >> i) & 1;
    const rawB = (cpu.b >> i) & 1;
    b = rawB ^ su;
    const axb = a ^ b;
    sum = axb ^ carry;
    carry = (a & b) | (carry & axb);
  }
  return { a: (cpu.a >> bit) & 1, bRaw: (cpu.b >> bit) & 1, b, cin: bitCarryIn(cpu, bit, su), sum, cout: carry, su };
}

function bitCarryIn(cpu, bit, su) {
  let carry = su;
  for (let i = 0; i < bit; i++) {
    const a = (cpu.a >> i) & 1;
    const b = ((cpu.b >> i) & 1) ^ su;
    const axb = a ^ b;
    carry = (a & b) | (carry & axb);
  }
  return carry;
}

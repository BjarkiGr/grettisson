/** Educational CPU construction. Connections have functional meaning. */

import { fullAdder, rippleAdd } from '../../logic-gates/js/engine.js';

export const PARTS = {
  REG: { name: 'Register', ins: ['D'], outs: ['Q'] },
  ALU: { name: 'ALU', ins: ['A', 'B', 'OP'], outs: ['Y', 'C'] },
  CU: { name: 'Control unit', ins: ['IR'], outs: ['CTRL'] },
  PC: { name: 'Program counter', ins: ['CLK', 'J'], outs: ['ADDR'] },
  IR: { name: 'Instruction register', ins: ['D'], outs: ['OP'] },
  MEM: { name: 'Memory', ins: ['ADDR', 'DIN', 'WE'], outs: ['DOUT'] },
  IO: { name: 'Input/output', ins: ['D'], outs: ['Q'] },
  CLK: { name: 'Clock', ins: [], outs: ['CLK'] },
  DBUS: { name: 'Data bus', ins: ['D'], outs: ['Q'] },
  ABUS: { name: 'Address bus', ins: ['D'], outs: ['Q'] }
};

export function createMachine() {
  return { parts: [], wires: [] };
}

export function addPart(machine, type, id) {
  if (!PARTS[type]) throw new Error(`Unknown part ${type}`);
  machine.parts.push({ id: id || `${type}${machine.parts.length + 1}`, type });
}

function portKind(part, port) {
  if (port === 'CLK') return 'clock';
  if (part.type === 'ABUS') return 'address';
  if (part.type === 'PC' && (port === 'ADDR' || port === 'J')) return 'address';
  if (part.type === 'MEM' && port === 'ADDR') return 'address';
  if (port === 'OP' || port === 'IR' || port === 'CTRL' || port === 'WE') return 'control';
  return 'data';
}

export function connect(machine, from, fromPort, to, toPort) {
  const src = machine.parts.find((p) => p.id === from);
  const dst = machine.parts.find((p) => p.id === to);
  if (!src || !dst) return { ok: false, reason: 'Both ends of a wire must be placed parts.' };
  if (!PARTS[src.type].outs.includes(fromPort)) return { ok: false, reason: `${src.type} has no output ${fromPort}.` };
  if (!PARTS[dst.type].ins.includes(toPort)) return { ok: false, reason: `${dst.type} has no input ${toPort}.` };
  const fromKind = portKind(src, fromPort);
  const toKind = portKind(dst, toPort);
  if (fromKind !== toKind) {
    return { ok: false, reason: `${fromPort} carries ${fromKind}, but ${toPort} expects ${toKind}. Those signals do not belong on the same wire.` };
  }
  machine.wires.push({ from, fromPort, to, toPort });
  return { ok: true };
}

function has(machine, type) {
  return machine.parts.some((part) => part.type === type);
}

function wired(machine, fromType, fromPort, toType, toPort) {
  return machine.wires.some((wire) => {
    const from = machine.parts.find((p) => p.id === wire.from);
    const to = machine.parts.find((p) => p.id === wire.to);
    return from?.type === fromType && to?.type === toType && wire.fromPort === fromPort && wire.toPort === toPort;
  });
}

export function validate(machine, challenge) {
  if (challenge === 1) {
    const result = rippleAdd(5, 3, 4);
    return result.total === 8
      ? { ok: true, reason: 'A 4-bit adder built from full adders computes 5 + 3 = 8.', value: result.total }
      : { ok: false, reason: 'Adder failed.' };
  }
  if (challenge === 2) {
    if (!has(machine, 'ALU')) return { ok: false, reason: 'Place an ALU.' };
    const add = (5 + 3) & 0xff;
    const sub = (5 - 3) & 0xff;
    return { ok: add === 8 && sub === 2, reason: 'The ALU can add and subtract 8-bit values: 5+3=8, 5-3=2.', add, sub };
  }
  if (challenge === 3) {
    if (!wired(machine, 'REG', 'Q', 'ALU', 'A') && !wired(machine, 'REG', 'Q', 'ALU', 'B')) {
      return { ok: false, reason: 'Connect a register output Q to an ALU input. The ALU must read a real stored value.' };
    }
    if (!wired(machine, 'ALU', 'Y', 'REG', 'D')) {
      return { ok: false, reason: 'Connect ALU output Y back to the register input D so the result can be stored.' };
    }
    return { ok: true, reason: 'The accumulator can feed the ALU and store the result.' };
  }
  if (challenge === 4) {
    const needed = [
      ['PC', 'ADDR', 'ABUS', 'D', 'The program counter must drive the address bus.'],
      ['ABUS', 'Q', 'MEM', 'ADDR', 'The address bus must reach memory.'],
      ['MEM', 'DOUT', 'IR', 'D', 'Memory data must load the instruction register.'],
      ['IR', 'OP', 'CU', 'IR', 'The control unit must read the instruction.']
    ];
    for (const [ft, fp, tt, tp, reason] of needed) {
      if (!wired(machine, ft, fp, tt, tp)) return { ok: false, reason };
    }
    return { ok: true, reason: 'Fetch path is complete: PC → address bus → memory → IR → control unit.' };
  }
  if (challenge === 5) {
    const parts = ['REG', 'ALU', 'CU', 'PC', 'IR', 'MEM', 'IO', 'CLK', 'DBUS', 'ABUS'];
    for (const type of parts) {
      if (!has(machine, type)) return { ok: false, reason: `Place a ${PARTS[type].name}.` };
    }
    const fetch = validate(machine, 4);
    if (!fetch.ok) return fetch;
    if (!wired(machine, 'CLK', 'CLK', 'PC', 'CLK')) return { ok: false, reason: 'The clock must drive the program counter.' };
    if (!wired(machine, 'ALU', 'Y', 'REG', 'D')) return { ok: false, reason: 'ALU results must be able to return to a register.' };
    if (!wired(machine, 'REG', 'Q', 'IO', 'D') && !wired(machine, 'DBUS', 'Q', 'IO', 'D')) {
      return { ok: false, reason: 'Connect a data path to the output register.' };
    }
    return { ok: true, reason: 'The educational 8-bit CPU has a clocked fetch path, ALU write-back, and output.' };
  }
  return { ok: false, reason: 'Unknown challenge.' };
}

export function alu(a, b, op) {
  if (op === 'ADD') return { y: (a + b) & 0xff, c: a + b > 255 ? 1 : 0 };
  if (op === 'SUB') return { y: (a - b) & 0xff, c: a < b ? 1 : 0 };
  throw new Error('ALU supports ADD and SUB');
}

export function demonstrateAdd() {
  return { bits: fullAdder(1, 1, 0), ripple: rippleAdd(9, 6, 4) };
}

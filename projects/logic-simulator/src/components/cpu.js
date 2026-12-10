// =========================================================
// CPU8: a complete 8-bit CPU assembled entirely from the
// existing components (REGISTER, ALU, RAM, ROM, COUNTER,
// MUX2, ADDER, SPLIT, DEC2/DEC3, AND/OR/NOT, IS_ZERO).
//
// The CPU is exposed as a single component with CLK / RESET
// inputs and ACC / PC / IR / ZERO / CARRY / HALTED outputs.
// Internally it builds a sub-circuit (a real Circuit of the
// parts above) and simulates it, so it composes with the rest
// of the library exactly like a MACRO preset does.
//
// Instruction set (2-byte instructions: opcode, operand):
//   0 LOAD  addr   ACC <- RAM[addr]
//   1 STORE addr   RAM[addr] <- ACC
//   2 ADD   imm    ACC <- ACC + imm      (carry -> CARRY)
//   3 SUB   imm    ACC <- ACC - imm      (borrow -> CARRY)
//   4 JMP   addr   PC <- addr
//   5 JZ    addr   PC <- addr if ZERO
//   6 HALT  -      gate the clock off (freeze the CPU)
//   7 NOP   -      do nothing
//
// Micro-architecture: a mod-3 step sequencer (FETCH, OPERAND,
// EXECUTE) drives a combinational control unit that decodes the
// IR opcode and steers the datapath. The clock is gated by
//   internalClk = CLK & (~HALT_decode | RESET)
// so a HALT instruction freezes the CPU and RESET revives it.
// =========================================================
import { register } from '../core/registry.js';
import { Circuit } from '../core/circuit.js';
import { Simulator } from '../core/simulator.js';

// Opcode constants (also used by tests / the properties editor).
export const OP = {
  LOAD: 0, STORE: 1, ADD: 2, SUB: 3, JMP: 4, JZ: 5, HALT: 6, NOP: 7,
};

// Default demo program: count down from 5, storing each value to
// RAM[64], then HALT. Mirrors the cpu-8bit example so the two stay
// consistent. Addresses: ADD@0, loop STORE@2, SUB@4, JZ@6, JMP@8,
// done HALT@10.
export const DEFAULT_PROGRAM = [
  OP.ADD, 5,      // 0: ACC = 0 + 5
  OP.STORE, 64,   // 2: loop: RAM[64] = ACC
  OP.SUB, 1,      // 4: ACC = ACC - 1
  OP.JZ, 10,      // 6: if ACC == 0 goto done
  OP.JMP, 2,      // 8: goto loop
  OP.HALT, 0,     // 10: done: halt
];

// Build the CPU sub-circuit from the existing components. Returns the
// Circuit; the caller locates the PORT_IN / PORT_OUT boundary parts to
// drive and observe it (they are ordered top-to-bottom by y).
export function buildCpuCircuit(program) {
  const c = new Circuit();
  c.name = 'CPU8 core';
  const add = (type, x, y, props, id) => c.addComponent(type, x, y, props || {}, id);
  const wire = (a, ap, b, bp) => {
    const r = c.connect(a.id, ap, b.id, bp);
    if (!r.ok) throw new Error('wire ' + a.type + '.' + ap + ' -> ' + b.type + '.' + bp + ': ' + r.reason);
  };
  const prog = Array.isArray(program) ? program : DEFAULT_PROGRAM;

  // ---- boundary ports (y order defines pin order) ----
  const pCLK = add('PORT_IN', 0, 0, { width: 1, name: 'CLK' });
  const pRESET = add('PORT_IN', 0, 60, { width: 1, name: 'RESET' });
  const pACC = add('PORT_OUT', 1560, 0, { width: 8, name: 'ACC' });
  const pPC = add('PORT_OUT', 1560, 90, { width: 8, name: 'PC' });
  const pIR = add('PORT_OUT', 1560, 180, { width: 8, name: 'IR' });
  const pZERO = add('PORT_OUT', 1560, 260, { width: 1, name: 'ZERO' });
  const pCARRY = add('PORT_OUT', 1560, 320, { width: 1, name: 'CARRY' });
  const pHALTED = add('PORT_OUT', 1560, 380, { width: 1, name: 'HALTED' });

  // ---- constants ----
  const HIGH = add('HIGH', 20, 20);
  const LOW = add('LOW', 20, 90);
  const CONST1 = add('INPUT', 20, 160, { width: 8, value: 1 });
  // ALU operation codes use the ALU's own encoding (0 = ADD, 1 = SUB),
  // which is distinct from the CPU instruction opcodes (ADD = 2, SUB = 3).
  // The opMux below selects OPA for ADD and OPB for SUB.
  const OPA = add('INPUT', 20, 240, { width: 3, value: 0 }); // ALU ADD
  const OPB = add('INPUT', 20, 320, { width: 3, value: 1 }); // ALU SUB

  // ---- clock gate: internalClk = CLK & (~HALT_decode | RESET) ----
  const haltNot = add('NOT', 130, 120);
  const resetOr = add('OR', 230, 120);
  const clkGate = add('AND', 330, 60, {}, 'clkgate');
  wire(pCLK, 0, clkGate, 0);
  wire(pRESET, 0, resetOr, 1);
  wire(resetOr, 0, clkGate, 1);
  // haltNot -> resetOr[0] is wired once opDec exists (below).

  // ---- step sequencer (mod-3) + decode ----
  const STEP = add('COUNTER', 430, 20, { width: 2 });
  const stepSplit = add('SPLIT', 530, 20, { width: 2 });
  const stepDec = add('DEC2', 610, 20);
  const stepRstOr = add('OR', 530, 130); // STEP.RST = stepDec.D2 | RESET
  wire(clkGate, 0, STEP, 0);
  wire(HIGH, 0, STEP, 1);
  wire(STEP, 0, stepSplit, 0);
  wire(stepSplit, 0, stepDec, 1);
  wire(stepSplit, 1, stepDec, 2);
  wire(HIGH, 0, stepDec, 0);
  wire(stepDec, 2, stepRstOr, 0);
  wire(pRESET, 0, stepRstOr, 1);
  wire(stepRstOr, 0, STEP, 2);

  // ---- program counter ----
  const PC = add('REGISTER', 430, 210, { width: 8 }, 'pc');
  const pcAdd = add('ADDER', 430, 330, { width: 8 });
  const pcMux = add('MUX2', 610, 270, { width: 8 });
  wire(PC, 0, pcAdd, 0);
  wire(CONST1, 0, pcAdd, 1);
  wire(LOW, 0, pcAdd, 2);
  wire(pcAdd, 0, pcMux, 0);
  wire(pcMux, 0, PC, 0);
  wire(pRESET, 0, PC, 3);
  wire(clkGate, 0, PC, 1);

  // ---- program memory ----
  const ROM = add('ROM', 750, 210, { width: 8, addrWidth: 8, data: prog.slice() });
  wire(PC, 0, ROM, 0);
  wire(HIGH, 0, ROM, 1);

  // ---- instruction + operand registers ----
  const IR = add('REGISTER', 750, 20, { width: 8 }, 'ir');
  const ARG = add('REGISTER', 750, 390, { width: 8 }, 'arg');
  wire(ROM, 0, IR, 0);
  wire(ROM, 0, ARG, 0);
  wire(pRESET, 0, IR, 3);
  wire(pRESET, 0, ARG, 3);
  wire(clkGate, 0, IR, 1);
  wire(clkGate, 0, ARG, 1);
  wire(ARG, 0, pcMux, 1); // ARG.Q -> PC mux I1 (jump target)

  // ---- opcode decode ----
  const opSplit = add('SPLIT', 870, 20, { width: 3 });
  const opDec = add('DEC3', 950, 20);
  wire(IR, 0, opSplit, 0);
  wire(opSplit, 0, opDec, 1);
  wire(opSplit, 1, opDec, 2);
  wire(opSplit, 2, opDec, 3);
  wire(HIGH, 0, opDec, 0);
  // HALT decode gates the clock (with the RESET override above).
  wire(opDec, OP.HALT, haltNot, 0);
  wire(haltNot, 0, resetOr, 0);

  // ---- accumulator + ALU ----
  const ACC = add('REGISTER', 430, 480, { width: 8 }, 'acc');
  const accMux = add('MUX2', 610, 480, { width: 8 });
  const ALU = add('ALU', 750, 520, { width: 8 });
  const opMux = add('MUX2', 610, 600, { width: 3 });
  wire(ACC, 0, ALU, 0);
  wire(ARG, 0, ALU, 1);
  wire(opMux, 0, ALU, 2);
  wire(ALU, 0, accMux, 0);
  wire(accMux, 0, ACC, 0);
  wire(pRESET, 0, ACC, 3);
  wire(clkGate, 0, ACC, 1);
  wire(OPA, 0, opMux, 0);
  wire(OPB, 0, opMux, 1);

  // ---- data memory ----
  const RAM = add('RAM', 950, 480, { width: 8, addrWidth: 8 }, 'ram');
  wire(ACC, 0, RAM, 0);
  wire(ARG, 0, RAM, 1);
  wire(HIGH, 0, RAM, 4);
  wire(clkGate, 0, RAM, 3);
  wire(RAM, 0, accMux, 1); // RAM.Q -> ACC mux I1 (LOAD source)

  // ---- flags ----
  const ZERO = add('IS_ZERO', 950, 390, { width: 8 });
  wire(ACC, 0, ZERO, 0);

  // ---- control: jumpTaken = step2 & (JMP | (JZ & zero)) ----
  const and1 = add('AND', 1070, 120);
  const or1 = add('OR', 1170, 120);
  const and2 = add('AND', 1270, 120);
  wire(opDec, OP.JZ, and1, 0);
  wire(ZERO, 0, and1, 1);
  wire(opDec, OP.JMP, or1, 0);
  wire(and1, 0, or1, 1);
  wire(stepDec, 2, and2, 0);
  wire(or1, 0, and2, 1);
  wire(and2, 0, pcMux, 2);

  // ---- control: PC_en = step0 | step1 | jumpTaken ----
  const or2 = add('OR', 1070, 220);
  const or3 = add('OR', 1170, 220);
  wire(stepDec, 0, or2, 0);
  wire(stepDec, 1, or2, 1);
  wire(or2, 0, or3, 0);
  wire(and2, 0, or3, 1);
  wire(or3, 0, PC, 2);

  // ---- control: ACC_en = step2 & (LOAD | ADD | SUB) ----
  const or4 = add('OR', 1070, 320);
  const or5 = add('OR', 1170, 320);
  const and3 = add('AND', 1270, 320);
  wire(opDec, OP.LOAD, or4, 0);
  wire(opDec, OP.ADD, or4, 1);
  wire(or4, 0, or5, 0);
  wire(opDec, OP.SUB, or5, 1);
  wire(stepDec, 2, and3, 0);
  wire(or5, 0, and3, 1);
  wire(and3, 0, ACC, 2);

  // ---- control: ACC_src (LOAD) and ALU op (SUB) ----
  wire(opDec, OP.LOAD, accMux, 2);
  wire(opDec, OP.SUB, opMux, 2);

  // ---- control: RAM_we = step2 & STORE ----
  const and4 = add('AND', 1270, 420);
  wire(stepDec, 2, and4, 0);
  wire(opDec, OP.STORE, and4, 1);
  wire(and4, 0, RAM, 2);

  // ---- control: IR_en, ARG_en ----
  wire(stepDec, 0, IR, 2);
  wire(stepDec, 1, ARG, 2);

  // ---- outputs ----
  wire(ACC, 0, pACC, 0);
  wire(PC, 0, pPC, 0);
  wire(IR, 0, pIR, 0);
  wire(ZERO, 0, pZERO, 0);
  wire(ALU, 2, pCARRY, 0); // ALU Cout
  wire(opDec, OP.HALT, pHALTED, 0);

  return c;
}

// Lazily build (or rebuild, when props.program changes) the sub-circuit
// and cache it on the component. Returns the component for chaining.
function ensureSub(comp) {
  const prog = Array.isArray(comp.props.program) ? comp.props.program : DEFAULT_PROGRAM;
  if (!comp._sub || comp._subProgram !== prog) {
    comp._sub = buildCpuCircuit(prog);
    comp._subSim = new Simulator(comp._sub);
    comp._subProgram = prog;
    const inputs = [];
    const outputs = [];
    for (const inner of comp._sub.components.values()) {
      if (inner.type === 'PORT_IN') inputs.push(inner);
      else if (inner.type === 'PORT_OUT') outputs.push(inner);
    }
    inputs.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    outputs.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    comp._subPorts = { inputs, outputs };
  }
  return comp;
}

register({
  type: 'CPU8',
  label: '8-bit CPU',
  category: 'CPU',
  inputs: [{ name: 'CLK' }, { name: 'RESET' }],
  outputs: [
    { name: 'ACC', width: 8 },
    { name: 'PC', width: 8 },
    { name: 'IR', width: 8 },
    { name: 'ZERO' },
    { name: 'CARRY' },
    { name: 'HALTED' },
  ],
  size: { w: 150, h: 190 },
  defaultProps: () => ({ program: DEFAULT_PROGRAM.slice() }),
  evaluate(comp, sim) {
    ensureSub(comp);
    const ports = comp._subPorts;
    // Drive the boundary inputs, settle the core, read the outputs.
    ports.inputs.forEach((port, i) => { port._value = comp.in[i]; });
    comp._subSim.settle();
    ports.outputs.forEach((port, j) => { comp.out[j] = port.in[0]; });
  },
});
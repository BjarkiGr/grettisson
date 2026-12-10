// Dev tool: builds the 8-bit CPU demo circuit, saves it as an example,
// then reloads it and verifies it executes the demo program.
// Run: node projects/logic-simulator/tools/make-cpu.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { toJson, fromJson } from '../src/core/serializer.js';
import { bitsToNum } from '../src/core/value.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Demo program (2-byte instructions: opcode, operand).
//   ADD 5 ; loop: STORE 64 ; SUB 1 ; JZ done ; JMP loop ; done: HALT
// Opcodes: LOAD=0 STORE=1 ADD=2 SUB=3 JMP=4 JZ=5 HALT=6
const PROGRAM = [2, 5,  1, 64,  3, 1,  5, 10,  4, 2,  6, 0];

function buildCpu() {
  const c = new Circuit();
  c.name = '8-bit CPU';
  const add = (type, x, y, props, id) => c.addComponent(type, x, y, props || {}, id);
  const wire = (a, ap, b, bp) => {
    const r = c.connect(a.id, ap, b.id, bp);
    if (!r.ok) throw new Error('wire ' + a.type + '.' + ap + ' -> ' + b.type + '.' + bp + ': ' + r.reason);
  };

  // constants
  const HIGH = add('HIGH', 20, 20);
  const LOW = add('LOW', 20, 90);
  const CONST1 = add('INPUT', 20, 160, { width: 8, value: 1 });
  const OPA = add('INPUT', 20, 240, { width: 3, value: 0 });
  const OPB = add('INPUT', 20, 320, { width: 3, value: 1 });

  // clock + halt gate: clkGated = CLK & ~halt
  const CLK = add('CLOCK', 130, 20, { period: 2 });
  const haltNot = add('NOT', 130, 110);
  const clkGate = add('AND', 240, 60, {}, 'clkgate');
  wire(CLK, 0, clkGate, 0);

  // step counter (mod-3) + decode
  const STEP = add('COUNTER', 340, 20, { width: 2 });
  const stepSplit = add('SPLIT', 440, 20, { width: 2 });
  const stepDec = add('DEC2', 520, 20);
  wire(clkGate, 0, STEP, 0);
  wire(HIGH, 0, STEP, 1);
  wire(STEP, 0, stepSplit, 0);
  wire(stepSplit, 0, stepDec, 1);
  wire(stepSplit, 1, stepDec, 2);
  wire(HIGH, 0, stepDec, 0);

  // program counter
  const PC = add('REGISTER', 340, 150, { width: 8 }, 'pc');
  const pcAdd = add('ADDER', 340, 270, { width: 8 });
  const pcMux = add('MUX2', 520, 210, { width: 8 });
  wire(PC, 0, pcAdd, 0);
  wire(CONST1, 0, pcAdd, 1);
  wire(LOW, 0, pcAdd, 2);
  wire(pcAdd, 0, pcMux, 0);
  wire(pcMux, 0, PC, 0);
  wire(LOW, 0, PC, 3);
  wire(clkGate, 0, PC, 1);

  // program memory
  const ROM = add('ROM', 660, 150, { width: 8, addrWidth: 8, data: PROGRAM });
  wire(PC, 0, ROM, 0);
  wire(HIGH, 0, ROM, 1);

  // instruction + operand registers
  const IR = add('REGISTER', 660, 20, { width: 8 }, 'ir');
  const ARG = add('REGISTER', 660, 320, { width: 8 }, 'arg');
  wire(ROM, 0, IR, 0);
  wire(ROM, 0, ARG, 0);
  wire(LOW, 0, IR, 3);
  wire(LOW, 0, ARG, 3);
  wire(clkGate, 0, IR, 1);
  wire(clkGate, 0, ARG, 1);
  wire(ARG, 0, pcMux, 1);    // ARG.Q -> PC mux I1 (jump target)

  // opcode decode
  const opSplit = add('SPLIT', 780, 20, { width: 3 });
  const opDec = add('DEC3', 860, 20);
  wire(IR, 0, opSplit, 0);
  wire(opSplit, 0, opDec, 1);
  wire(opSplit, 1, opDec, 2);
  wire(opSplit, 2, opDec, 3);
  wire(HIGH, 0, opDec, 0);

  // accumulator + ALU
  const ACC = add('REGISTER', 340, 420, { width: 8 }, 'acc');
  const accMux = add('MUX2', 520, 420, { width: 8 });
  const ALU = add('ALU', 660, 460, { width: 8 });
  const opMux = add('MUX2', 520, 540, { width: 3 });
  wire(ACC, 0, ALU, 0);
  wire(ARG, 0, ALU, 1);
  wire(opMux, 0, ALU, 2);
  wire(ALU, 0, accMux, 0);
  wire(accMux, 0, ACC, 0);
  wire(LOW, 0, ACC, 3);
  wire(clkGate, 0, ACC, 1);
  wire(OPA, 0, opMux, 0);
  wire(OPB, 0, opMux, 1);

  // data memory
  const RAM = add('RAM', 860, 420, { width: 8, addrWidth: 8 }, 'ram');
  wire(ACC, 0, RAM, 0);
  wire(ARG, 0, RAM, 1);
  wire(HIGH, 0, RAM, 4);
  wire(clkGate, 0, RAM, 3);
  wire(RAM, 0, accMux, 1);

  // zero flag
  const ZERO = add('IS_ZERO', 860, 320, { width: 8 });
  wire(ACC, 0, ZERO, 0);

  // control: jumpTaken = step2 & (JMP | (JZ & zero))
  const and1 = add('AND', 980, 110);
  const or1 = add('OR', 1080, 110);
  const and2 = add('AND', 1180, 110);
  wire(opDec, 5, and1, 0);
  wire(ZERO, 0, and1, 1);
  wire(opDec, 4, or1, 0);
  wire(and1, 0, or1, 1);
  wire(stepDec, 2, and2, 0);
  wire(or1, 0, and2, 1);
  wire(and2, 0, pcMux, 2);

  // control: PC_en = step0 | step1 | jumpTaken
  const or2 = add('OR', 980, 210);
  const or3 = add('OR', 1080, 210);
  wire(stepDec, 0, or2, 0);
  wire(stepDec, 1, or2, 1);
  wire(or2, 0, or3, 0);
  wire(and2, 0, or3, 1);
  wire(or3, 0, PC, 2);

  // control: ACC_en = step2 & (LOAD | ADD | SUB)
  const or4 = add('OR', 980, 310);
  const or5 = add('OR', 1080, 310);
  const and3 = add('AND', 1180, 310);
  wire(opDec, 0, or4, 0);
  wire(opDec, 2, or4, 1);
  wire(or4, 0, or5, 0);
  wire(opDec, 3, or5, 1);
  wire(stepDec, 2, and3, 0);
  wire(or5, 0, and3, 1);
  wire(and3, 0, ACC, 2);

  // control: ACC_src (LOAD) and ALU op (SUB)
  wire(opDec, 0, accMux, 2);
  wire(opDec, 3, opMux, 2);

  // control: RAM_we = step2 & STORE
  const and4 = add('AND', 1180, 410);
  wire(stepDec, 2, and4, 0);
  wire(opDec, 1, and4, 1);
  wire(and4, 0, RAM, 2);

  // control: IR_en, ARG_en, step reset, halt
  wire(stepDec, 0, IR, 2);
  wire(stepDec, 1, ARG, 2);
  wire(stepDec, 2, STEP, 2);
  wire(opDec, 6, haltNot, 0);
  wire(haltNot, 0, clkGate, 1);

  return c;
}

// build + save
const cpu = buildCpu();
const json = toJson(cpu);
writeFileSync(path.join(dir, 'examples', 'cpu-8bit.json'), JSON.stringify(json, null, 2), 'utf8');
console.log('wrote examples/cpu-8bit.json (' + json.components.length + ' comps, ' + json.wires.length + ' wires)');

// reload + execute
const c2 = fromJson(JSON.parse(readFileSync(path.join(dir, 'examples', 'cpu-8bit.json'), 'utf8')));
const sim = new Simulator(c2);
sim.settle();
for (let i = 0; i < 600; i++) sim.tick();

let failures = 0;
const check = (n, ok) => { console.log((ok ? 'PASS' : 'FAIL') + '  ' + n); if (!ok) failures++; };
const acc = c2.getComponent('acc');
const ram = c2.getComponent('ram');
const accVal = bitsToNum(acc.out[0]);
const ram64 = ram.state.mem ? bitsToNum(ram.state.mem[64]) : -1;
check('no oscillation', !sim.oscillating);
check('ACC = 0 after countdown (got ' + accVal + ')', accVal === 0);
check('RAM[64] = 1 last stored (got ' + ram64 + ')', ram64 === 1);

console.log(failures === 0 ? 'CPU executes the program correctly!' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
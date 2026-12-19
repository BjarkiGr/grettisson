import { createCpu, snapshot, stepCpu } from '../js/sim.js';
import { describe } from '../js/parts.js';
import { PROGRAMS, assemble } from '../js/programs.js';

function run(source, limit = 20000) {
  const cpu = createCpu(assemble(source).bytes);
  const outs = [];
  for (let i = 0; i < limit && !cpu.halted; i++) {
    stepCpu(cpu);
    const s = snapshot(cpu);
    if (s.lastWrite === 'out') outs.push(s.out);
  }
  if (!cpu.halted) throw new Error('did not halt');
  return { cpu, outs };
}

function expect(name, got, want) {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) throw new Error(`${name}: got ${a}, want ${b}`);
}

expect('add', run(PROGRAMS.add.source).outs, [8]);
expect('countdown', run(PROGRAMS.countdown.source).outs, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
expect('multiply', run(PROGRAMS.multiply.source).outs, [24]);
expect('memory', run(PROGRAMS.memory.source).outs, [42, 17]);
expect('compare', run(PROGRAMS.compare.source).outs, [9]);

const wrap = run(`LDI 250
LDB 80
ADD
OUT
HLT`);
// LDB 80 loads the constant 1, so 250+1=251. Use a direct overflow case instead.
const overflow = createCpu(assemble(`LDI 200
STA 64
LDI 100
LDB 64
ADD
OUT
HLT`).bytes);
const seen = [];
for (let i = 0; i < 5000 && !overflow.halted; i++) {
  stepCpu(overflow);
  if (overflow.lastWrite === 'out') seen.push(overflow.out);
}
expect('overflow out', seen, [44]);
if (!overflow.carry) throw new Error('carry should be set after 200+100');

const snap = snapshot(createCpu(assemble(PROGRAMS.add.source).bytes));
const board = describe([], snap);
if (board.level !== 'board') throw new Error('board view');
const alu = describe(['alu'], snap);
if (alu.level !== 'blocks' || !alu.items.some((i) => i.id === 'fa0')) throw new Error('alu blocks');
const fa = describe(['alu', 'fa0'], snap);
if (fa.level !== 'gates' || !fa.gates.some((g) => g.id === 'xor1')) throw new Error('full adder gates');
const tx = describe(['alu', 'fa0', 'xor1'], snap);
if (tx.level !== 'transistors' || !tx.transistors.devices.length) throw new Error('xor transistors');
const ramBit = describe(['ram', 'row14', 'bit2'], snap);
if (ramBit.level !== 'gates') throw new Error('ram bit gates, got ' + ramBit.level);
const ramTx = describe(['ram', 'row14', 'bit2', 'nandQ'], snap);
if (ramTx.level !== 'transistors') throw new Error('ram transistors');
const aBit = describe(['a', 'bit0'], snap);
if (aBit.level !== 'gates') throw new Error('register bit gates');

void wrap;
console.log('8-bit cpu ok');

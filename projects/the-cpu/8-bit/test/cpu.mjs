import { createCpu, snapshot, stepCpu } from '../js/sim.js';
import { describe } from '../js/parts.js';

function runUntilOut(cpu, limit = 400) {
  const seen = [];
  for (let i = 0; i < limit; i++) {
    stepCpu(cpu);
    const s = snapshot(cpu);
    if (s.lastWrite === 'out') seen.push(s.out);
    if (seen.length >= 2) return seen;
  }
  return seen;
}

const cpu = createCpu();
const outs = runUntilOut(cpu);
if (outs[0] !== 21 || outs[1] !== 9) {
  console.error('expected outputs 21 then 9, got', outs);
  process.exit(1);
}

const snap = snapshot(cpu);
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

console.log('8-bit cpu ok', outs.join(','));

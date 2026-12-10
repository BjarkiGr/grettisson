// Tests for sequential + advanced components (Increment B).
// Run: node projects/logic-simulator/test/advanced-smoke.mjs
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { defOf } from '../src/core/component.js';
import { bitsToNum, numToBits } from '../src/core/value.js';

let failures = 0;
function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
  if (!ok) failures++;
}

// 1. Clock toggles with the tick counter.
{
  const c = new Circuit();
  const clk = c.addComponent('CLOCK', 0, 0);
  clk.props.period = 2;
  const sim = new Simulator(c);
  sim.settle();
  check('clock t0 low', clk.out[0] === 0);
  sim.tick();
  check('clock t1 high', clk.out[0] === 1);
  sim.tick();
  check('clock t2 low', clk.out[0] === 0);
  sim.tick();
  check('clock t3 high', clk.out[0] === 1);
}

// 2. DFF samples D on the rising clock edge and holds otherwise.
{
  const c = new Circuit();
  const clk = c.addComponent('CLOCK', 0, 0); clk.props.period = 2;
  const sw = c.addComponent('SWITCH', 0, 100);
  const dff = c.addComponent('DFF', 200, 0);
  c.connect(clk.id, 0, dff.id, 1);
  c.connect(sw.id, 0, dff.id, 0);
  const sim = new Simulator(c);
  sim.settle();
  sw.props.value = 1; sim.settle();
  sim.tick(); // t1 rising
  check('DFF latches D=1', dff.state.q === 1 && dff.out[0] === 1);
  check('DFF Qn inverse', dff.out[1] === 0);
  sw.props.value = 0; sim.settle();
  sim.tick(); // t2 falling - no trigger
  check('DFF holds on falling edge', dff.state.q === 1);
  sim.tick(); // t3 rising
  check('DFF latches D=0', dff.state.q === 0);
}

// 3. Counter increments on each rising edge (bus output).
{
  const c = new Circuit();
  const clk = c.addComponent('CLOCK', 0, 0); clk.props.period = 2;
  const en = c.addComponent('HIGH', 0, 100);
  const rst = c.addComponent('LOW', 0, 160);
  const cnt = c.addComponent('COUNTER', 200, 0, { width: 4 });
  c.connect(clk.id, 0, cnt.id, 0);
  c.connect(en.id, 0, cnt.id, 1);
  c.connect(rst.id, 0, cnt.id, 2);
  const sim = new Simulator(c);
  sim.settle();
  check('counter starts at 0', bitsToNum(cnt.out[0]) === 0);
  sim.tick(); // t1 rising -> 1
  check('counter=1', bitsToNum(cnt.out[0]) === 1);
  sim.tick(); sim.tick(); // t2 fall, t3 rise -> 2
  check('counter=2', bitsToNum(cnt.out[0]) === 2);
  sim.tick(); sim.tick(); // t4 fall, t5 rise -> 3
  check('counter=3', bitsToNum(cnt.out[0]) === 3);
}

// 4. Register loads D on EN+edge; RST clears; EN low holds.
{
  const c = new Circuit();
  const reg = c.addComponent('REGISTER', 0, 0, { width: 4 });
  const sim = new Simulator(c);
  const def = defOf(reg);
  reg.in[0] = numToBits(5, 4);
  reg.in[2] = 1; // EN
  reg.in[3] = 0; // RST
  def.onEdge(reg);
  check('register loads D=5', bitsToNum(reg.state.q) === 5);
  def.evaluate(reg, sim);
  check('register Q=5', bitsToNum(reg.out[0]) === 5);
  reg.in[3] = 1; // RST
  def.onEdge(reg);
  check('register RST clears', bitsToNum(reg.state.q) === 0);
  reg.in[0] = numToBits(9, 4);
  reg.in[3] = 0;
  reg.in[2] = 0; // EN low
  def.onEdge(reg);
  check('register holds when EN low', bitsToNum(reg.state.q) === 0);
}

// 5. Half adder + full adder (integration with switches).
{
  const c = new Circuit();
  const a = c.addComponent('SWITCH', 0, 0);
  const b = c.addComponent('SWITCH', 0, 100);
  const ha = c.addComponent('HALF_ADDER', 200, 0);
  c.connect(a.id, 0, ha.id, 0);
  c.connect(b.id, 0, ha.id, 1);
  const sim = new Simulator(c);
  a.props.value = 1; b.props.value = 1; sim.settle();
  check('half adder 1+1 sum=0 carry=1', ha.out[0] === 0 && ha.out[1] === 1);
  a.props.value = 1; b.props.value = 0; sim.settle();
  check('half adder 1+0 sum=1 carry=0', ha.out[0] === 1 && ha.out[1] === 0);
}
{
  const c = new Circuit();
  const a = c.addComponent('SWITCH', 0, 0);
  const b = c.addComponent('SWITCH', 0, 100);
  const cin = c.addComponent('SWITCH', 0, 200);
  const fa = c.addComponent('FULL_ADDER', 200, 0);
  c.connect(a.id, 0, fa.id, 0);
  c.connect(b.id, 0, fa.id, 1);
  c.connect(cin.id, 0, fa.id, 2);
  const sim = new Simulator(c);
  a.props.value = 1; b.props.value = 1; cin.props.value = 1; sim.settle();
  check('full adder 1+1+1 sum=1 cout=1', fa.out[0] === 1 && fa.out[1] === 1);
  a.props.value = 1; b.props.value = 0; cin.props.value = 0; sim.settle();
  check('full adder 1+0+0 sum=1 cout=0', fa.out[0] === 1 && fa.out[1] === 0);
}

// 6. n-bit adder (evaluate unit test).
{
  const c = new Circuit();
  const add = c.addComponent('ADDER', 0, 0, { width: 8 });
  const sim = new Simulator(c);
  add.in[0] = numToBits(200, 8);
  add.in[1] = numToBits(100, 8);
  add.in[2] = 0;
  defOf(add).evaluate(add, sim);
  check('adder 200+100 -> 44 carry 1', bitsToNum(add.out[0]) === 44 && add.out[1] === 1);
  add.in[0] = numToBits(10, 8);
  add.in[1] = numToBits(20, 8);
  defOf(add).evaluate(add, sim);
  check('adder 10+20 -> 30', bitsToNum(add.out[0]) === 30 && add.out[1] === 0);
}

// 7. ALU operations (evaluate unit test).
{
  const c = new Circuit();
  const alu = c.addComponent('ALU', 0, 0, { width: 8 });
  const sim = new Simulator(c);
  const run = (a, b, op) => {
    alu.in[0] = numToBits(a, 8);
    alu.in[1] = numToBits(b, 8);
    alu.in[2] = numToBits(op, 3);
    defOf(alu).evaluate(alu, sim);
    return { y: bitsToNum(alu.out[0]), z: alu.out[1], cout: alu.out[2] };
  };
  check('ALU ADD 200+100 -> 44', run(200, 100, 0).y === 44);
  check('ALU SUB 200-100 -> 100', run(200, 100, 1).y === 100);
  check('ALU AND', run(0b1100, 0b1010, 2).y === 0b1000);
  check('ALU OR', run(0b1100, 0b1010, 3).y === 0b1110);
  check('ALU XOR', run(0b1100, 0b1010, 4).y === 0b0110);
  check('ALU NOT 0 -> 255', run(0, 0, 5).y === 255);
  check('ALU Z flag set on zero', run(0, 0, 3).z === 1);
  check('ALU Z flag clear on nonzero', run(5, 0, 3).z === 0);
}

// 8. MUX2 / MUX4 (evaluate unit test).
{
  const c = new Circuit();
  const m2 = c.addComponent('MUX2', 0, 0, { width: 4 });
  const sim = new Simulator(c);
  m2.in[0] = numToBits(3, 4);
  m2.in[1] = numToBits(9, 4);
  m2.in[2] = 0;
  defOf(m2).evaluate(m2, sim);
  check('MUX2 S=0 selects I0', bitsToNum(m2.out[0]) === 3);
  m2.in[2] = 1;
  defOf(m2).evaluate(m2, sim);
  check('MUX2 S=1 selects I1', bitsToNum(m2.out[0]) === 9);
}
{
  const c = new Circuit();
  const m4 = c.addComponent('MUX4', 0, 0, { width: 4 });
  const sim = new Simulator(c);
  m4.in[0] = numToBits(1, 4);
  m4.in[1] = numToBits(2, 4);
  m4.in[2] = numToBits(4, 4);
  m4.in[3] = numToBits(8, 4);
  for (let s = 0; s < 4; s++) {
    m4.in[4] = s & 1;
    m4.in[5] = (s >> 1) & 1;
    defOf(m4).evaluate(m4, sim);
    check('MUX4 sel=' + s, bitsToNum(m4.out[0]) === (1 << s));
  }
}

// 9. Decoder 2:4 (integration with switches).
{
  const c = new Circuit();
  const e = c.addComponent('HIGH', 0, 0);
  const a = c.addComponent('SWITCH', 0, 100); a.props.value = 1;
  const b = c.addComponent('SWITCH', 0, 200); b.props.value = 0;
  const dec = c.addComponent('DEC2', 200, 0);
  c.connect(e.id, 0, dec.id, 0);
  c.connect(a.id, 0, dec.id, 1);
  c.connect(b.id, 0, dec.id, 2);
  const sim = new Simulator(c);
  sim.settle();
  check('DEC2 A=1,B=0 -> D1 only',
    dec.out[1] === 1 && dec.out[0] === 0 && dec.out[2] === 0 && dec.out[3] === 0);
}

// 10. RAM write then read (onEdge/evaluate unit test).
{
  const c = new Circuit();
  const ram = c.addComponent('RAM', 0, 0, { width: 8, addrWidth: 4 });
  const sim = new Simulator(c);
  const def = defOf(ram);
  ram.in[0] = numToBits(42, 8); // D
  ram.in[1] = numToBits(5, 4);  // A
  ram.in[2] = 1;                // WE
  ram.in[4] = 1;                // OE
  def.onEdge(ram);              // clock edge writes
  def.evaluate(ram, sim);       // read
  check('RAM write+read 42@5', bitsToNum(ram.out[0]) === 42);
  ram.in[1] = numToBits(5, 4);
  def.evaluate(ram, sim);
  check('RAM reads back 42', bitsToNum(ram.out[0]) === 42);
  ram.in[4] = 0; // OE low
  def.evaluate(ram, sim);
  check('RAM OE low -> 0', bitsToNum(ram.out[0]) === 0);
}

// 11. ROM reads from props.data.
{
  const c = new Circuit();
  const rom = c.addComponent('ROM', 0, 0, { width: 8, addrWidth: 4, data: [10, 20, 30] });
  const sim = new Simulator(c);
  rom.in[0] = numToBits(2, 4); // A=2
  rom.in[1] = 1;               // OE
  defOf(rom).evaluate(rom, sim);
  check('ROM reads data[2]=30', bitsToNum(rom.out[0]) === 30);
  rom.in[0] = numToBits(1, 4);
  defOf(rom).evaluate(rom, sim);
  check('ROM reads data[1]=20', bitsToNum(rom.out[0]) === 20);
}

console.log(failures === 0 ? 'All advanced checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
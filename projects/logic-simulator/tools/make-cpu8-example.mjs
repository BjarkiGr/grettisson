// Dev tool: builds an example circuit that places the CPU8 component with
// a clock, a reset switch and bus outputs, saves it as an example, then
// reloads it and verifies it executes the built-in countdown program.
// Run: node projects/logic-simulator/tools/make-cpu8-example.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { toJson, fromJson } from '../src/core/serializer.js';
import { bitsToNum } from '../src/core/value.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function buildExample() {
  const c = new Circuit();
  c.name = '8-bit CPU (component)';
  const cpu = c.addComponent('CPU8', 320, 200);
  const clk = c.addComponent('CLOCK', 100, 150, { period: 2 });
  const rst = c.addComponent('SWITCH', 100, 280); // RESET = 0 (run)
  const outACC = c.addComponent('OUTPUT', 600, 140, { width: 8 });
  const outPC = c.addComponent('OUTPUT', 600, 240, { width: 8 });
  const outIR = c.addComponent('OUTPUT', 600, 340, { width: 8 });
  const ledHalt = c.addComponent('LED', 600, 440);
  c.connect(clk.id, 0, cpu.id, 0);     // CLOCK -> CLK
  c.connect(rst.id, 0, cpu.id, 1);     // SWITCH -> RESET
  c.connect(cpu.id, 0, outACC.id, 0);  // ACC
  c.connect(cpu.id, 1, outPC.id, 0);   // PC
  c.connect(cpu.id, 2, outIR.id, 0);   // IR
  c.connect(cpu.id, 5, ledHalt.id, 0); // HALTED
  return c;
}

// build + save
const ex = buildExample();
const json = toJson(ex);
writeFileSync(path.join(dir, 'examples', 'cpu8-component.json'), JSON.stringify(json, null, 2), 'utf8');
console.log('wrote examples/cpu8-component.json (' + json.components.length + ' comps, ' + json.wires.length + ' wires)');

// reload + execute
const c2 = fromJson(JSON.parse(readFileSync(path.join(dir, 'examples', 'cpu8-component.json'), 'utf8')));
const sim = new Simulator(c2);
sim.settle();
for (let i = 0; i < 600; i++) sim.tick();
const cpu2 = [...c2.components.values()].find((x) => x.type === 'CPU8');
const acc = bitsToNum(cpu2.out[0]);
const halted = cpu2.out[5];
let ok = true;
const check = (n, pass) => { console.log((pass ? 'PASS' : 'FAIL') + '  ' + n); if (!pass) ok = false; };
check('no oscillation', !sim.oscillating);
check('ACC counts down to 0', acc === 0);
check('HALTED is set', halted === 1);
console.log(ok ? 'CPU8 component example runs correctly!' : 'CPU8 component example FAILED.');
process.exit(ok ? 0 : 1);
// Verifies the CPU8 component: a complete 8-bit CPU assembled from the
// existing parts. Runs the default countdown program and a custom program,
// and checks that RESET revives a halted CPU.
// Run: node projects/logic-simulator/test/cpu8-smoke.mjs
import { has, get } from '../src/core/registry.js';
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { buildCpuCircuit, OP, DEFAULT_PROGRAM } from '../src/components/cpu.js';
import { bitsToNum } from '../src/core/value.js';

let failures = 0;
function check(name, ok) { console.log((ok ? 'PASS' : 'FAIL') + '  ' + name); if (!ok) failures++; }

// 1. CPU8 is registered with the expected pin layout.
check('registry has CPU8', has('CPU8'));
{
  const def = get('CPU8');
  check('CPU8 has 2 inputs (CLK, RESET)', def.inputs.length === 2);
  check('CPU8 has 6 outputs', def.outputs.length === 6);
  check('CPU8 category is CPU', def.category === 'CPU');
}

// 2. buildCpuCircuit produces a valid core with the expected parts.
{
  const sub = buildCpuCircuit(DEFAULT_PROGRAM);
  const types = [...sub.components.values()].map((c) => c.type);
  check('cpu core has a ROM', types.includes('ROM'));
  check('cpu core has a RAM', types.includes('RAM'));
  check('cpu core has an ALU', types.includes('ALU'));
  check('cpu core has 2 boundary inputs', types.filter((t) => t === 'PORT_IN').length === 2);
  check('cpu core has 6 boundary outputs', types.filter((t) => t === 'PORT_OUT').length === 6);
}

// Helper: a parent circuit with a CPU8 + CLOCK + RESET switch.
function buildParent(program) {
  const c = new Circuit();
  const cpu = c.addComponent('CPU8', 0, 0, program ? { program } : {});
  const clk = c.addComponent('CLOCK', 0, 0, { period: 2 });
  const rst = c.addComponent('SWITCH', 0, 120); // RESET = 0 by default
  c.connect(clk.id, 0, cpu.id, 0); // CLK
  c.connect(rst.id, 0, cpu.id, 1); // RESET
  return { c, cpu, clk, rst };
}
function internalRam(cpu) {
  return [...cpu._sub.components.values()].find((x) => x.type === 'RAM');
}

// 3. Default program: count down from 5, storing each value, then halt.
{
  const { c, cpu, rst } = buildParent(null);
  const sim = new Simulator(c);
  sim.settle();
  for (let i = 0; i < 600; i++) sim.tick();
  check('default: no oscillation', !sim.oscillating);
  check('default: ACC counts down to 0', bitsToNum(cpu.out[0]) === 0);
  check('default: HALTED is set', cpu.out[5] === 1);
  const ram = internalRam(cpu);
  check('default: RAM[64] holds last stored value (1)',
    !!ram && !!ram.state.mem && bitsToNum(ram.state.mem[64]) === 1);

  // 4. RESET revives the halted CPU (PC and HALTED return to their start).
  rst.props.value = 1;
  sim.settle();
  for (let i = 0; i < 12; i++) sim.tick();
  check('reset: HALTED clears', cpu.out[5] === 0);
  check('reset: PC returns to 0', bitsToNum(cpu.out[1]) === 0);
}

// 5. Custom program: ADD 7 then HALT.
{
  const { c, cpu } = buildParent([OP.ADD, 7, OP.HALT, 0]);
  const sim = new Simulator(c);
  sim.settle();
  for (let i = 0; i < 200; i++) sim.tick();
  check('custom: no oscillation', !sim.oscillating);
  check('custom: ACC = 7', bitsToNum(cpu.out[0]) === 7);
  check('custom: HALTED is set', cpu.out[5] === 1);
}

// 6. A LOAD/STORE round-trip through data memory.
{
  // ADD 20 ; STORE 200 ; LOAD 200 ; HALT  -> ACC should end at 20.
  const prog = [OP.ADD, 20, OP.STORE, 200, OP.LOAD, 200, OP.HALT, 0];
  const { c, cpu } = buildParent(prog);
  const sim = new Simulator(c);
  sim.settle();
  for (let i = 0; i < 300; i++) sim.tick();
  check('mem: no oscillation', !sim.oscillating);
  check('mem: ACC = 20 after STORE+LOAD', bitsToNum(cpu.out[0]) === 20);
  const ram = internalRam(cpu);
  check('mem: RAM[200] = 20', !!ram && !!ram.state.mem && bitsToNum(ram.state.mem[200]) === 20);
}

console.log(failures === 0 ? 'All CPU8 checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
// Tests for the hierarchical macro (preset) system.
// Run: node projects/logic-simulator/test/macro-smoke.mjs
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { circuitToMacro } from '../src/components/macro.js';
import { getMacro } from '../src/core/macros.js';
import { toJson, fromJson } from '../src/core/serializer.js';
import { numToBits, bitsToNum } from '../src/core/value.js';

let failures = 0;
function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
  if (!ok) failures++;
}

// A sub-circuit: two inputs -> AND -> output.
function buildAndSubcircuit() {
  const sub = new Circuit();
  sub.name = 'AND preset';
  const inA = sub.addComponent('PORT_IN', 0, 0, { width: 1, name: 'A' });
  const inB = sub.addComponent('PORT_IN', 0, 80, { width: 1, name: 'B' });
  const and = sub.addComponent('AND', 150, 40);
  const out = sub.addComponent('PORT_OUT', 300, 40, { width: 1, name: 'Y' });
  sub.connect(inA.id, 0, and.id, 0);
  sub.connect(inB.id, 0, and.id, 1);
  sub.connect(and.id, 0, out.id, 0);
  return sub;
}

// 1. circuitToMacro builds a macro with the right port mapping.
{
  const sub = buildAndSubcircuit();
  const macro = circuitToMacro(sub, 'AND preset');
  check('macro created', !!macro && !!macro.id);
  check('macro has 2 inputs', macro.inputs.length === 2);
  check('macro has 1 output', macro.outputs.length === 1);
  check('macro input names A,B', macro.inputs[0].name === 'A' && macro.inputs[1].name === 'B');
  check('macro output name Y', macro.outputs[0].name === 'Y');
  check('macro retrievable', getMacro(macro.id) === macro);
}

// 2. Place the macro in a parent circuit and simulate propagation.
{
  const macro = circuitToMacro(buildAndSubcircuit(), 'AND preset');
  const parent = new Circuit();
  const swA = parent.addComponent('SWITCH', 0, 0);
  const swB = parent.addComponent('SWITCH', 0, 100);
  const m = parent.addComponent('MACRO', 200, 0, { macroId: macro.id });
  const led = parent.addComponent('LED', 400, 0);
  parent.connect(swA.id, 0, m.id, 0);
  parent.connect(swB.id, 0, m.id, 1);
  parent.connect(m.id, 0, led.id, 0);
  const sim = new Simulator(parent);
  sim.settle();
  swA.props.value = 1; swB.props.value = 0; sim.settle();
  check('macro AND(1,0) -> 0', led.in[0] === 0);
  swA.props.value = 1; swB.props.value = 1; sim.settle();
  check('macro AND(1,1) -> 1', led.in[0] === 1);
}

// 3. A circuit containing a macro survives a serialization round-trip.
{
  const macro = circuitToMacro(buildAndSubcircuit(), 'AND preset');
  const parent = new Circuit();
  parent.addComponent('MACRO', 0, 0, { macroId: macro.id });
  const parent2 = fromJson(toJson(parent));
  const m2 = [...parent2.components.values()][0];
  check('round-trip keeps the macro', parent2.components.size === 1 && m2.type === 'MACRO');
  check('round-trip keeps macroId', m2.props.macroId === macro.id);
  const sim = new Simulator(parent2);
  sim.settle();
  check('round-trip macro still evaluates', m2.out.length === 1);
}

// 4. A sequential macro (DFF) ticks in sync with the parent clock.
{
  const sub = new Circuit();
  const dIn = sub.addComponent('PORT_IN', 0, 0, { width: 1, name: 'D' });
  const clkIn = sub.addComponent('PORT_IN', 0, 80, { width: 1, name: 'CLK' });
  const dff = sub.addComponent('DFF', 150, 40);
  const qOut = sub.addComponent('PORT_OUT', 300, 40, { width: 1, name: 'Q' });
  sub.connect(dIn.id, 0, dff.id, 0);
  sub.connect(clkIn.id, 0, dff.id, 1);
  sub.connect(dff.id, 0, qOut.id, 0);
  const macro = circuitToMacro(sub, 'DFF preset');

  const parent = new Circuit();
  const clk = parent.addComponent('CLOCK', 0, 0); clk.props.period = 2;
  const dSw = parent.addComponent('SWITCH', 0, 100);
  const m = parent.addComponent('MACRO', 200, 0, { macroId: macro.id });
  parent.connect(clk.id, 0, m.id, 1); // CLK
  parent.connect(dSw.id, 0, m.id, 0); // D
  const sim = new Simulator(parent);
  sim.settle();
  dSw.props.value = 1; sim.settle();
  sim.tick(); // t1 rising edge samples D=1
  check('sequential macro latches D=1', m.out[0] === 1);
  dSw.props.value = 0; sim.settle();
  sim.tick(); // t2 falling - holds
  check('sequential macro holds on falling edge', m.out[0] === 1);
  sim.tick(); // t3 rising edge samples D=0
  check('sequential macro latches D=0', m.out[0] === 0);
}

// 5. A multi-bit macro (4-bit adder preset) propagates buses.
{
  const sub = new Circuit();
  const aIn = sub.addComponent('PORT_IN', 0, 0, { width: 4, name: 'A' });
  const bIn = sub.addComponent('PORT_IN', 0, 100, { width: 4, name: 'B' });
  const add = sub.addComponent('ADDER', 160, 40, { width: 4 });
  const sOut = sub.addComponent('PORT_OUT', 320, 40, { width: 4, name: 'Sum' });
  sub.connect(aIn.id, 0, add.id, 0);
  sub.connect(bIn.id, 0, add.id, 1);
  sub.connect(add.id, 0, sOut.id, 0);
  const macro = circuitToMacro(sub, 'Adder4 preset');

  const parent = new Circuit();
  const m = parent.addComponent('MACRO', 0, 0, { macroId: macro.id });
  const sim = new Simulator(parent);
  // drive the macro inputs directly, then settle
  m.in[0] = numToBits(1, 4); // A = 1
  m.in[1] = numToBits(2, 4); // B = 2
  // settle will reset inputs from wires (none) -> use evaluate path via a fake drive
  // instead, connect nothing and check via direct evaluate
  const { defOf } = await import('../src/core/component.js');
  defOf(m).evaluate(m, sim);
  const sum = m.out[0];
  check('multi-bit macro 1+2=3', bitsToNum(sum) === 3);
}

console.log(failures === 0 ? 'All macro checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
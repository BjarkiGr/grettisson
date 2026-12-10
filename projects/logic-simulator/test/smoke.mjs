// Smoke test for the digital logic simulator.
// Covers the core engine, the example circuits, HTML/module wiring
// and that every module imports cleanly. No DOM required.
// Run: node projects/logic-simulator/test/smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { has, all } from '../src/core/registry.js';
import '../src/components/index.js';
import { createComponent, defOf, normalizePins } from '../src/core/component.js';
import { Circuit } from '../src/core/circuit.js';
import { Simulator } from '../src/core/simulator.js';
import { toJson, fromJson, SCHEMA_VERSION } from '../src/core/serializer.js';
import { History } from '../src/core/history.js';
import { eq, isHigh, format, defaultValue } from '../src/core/value.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
  if (!ok) failures++;
}

// 1. Registry: all Phase-1 types present.
const expected = ['AND','OR','NOT','NAND','NOR','XOR','XNOR','SWITCH','LED','HIGH','LOW'];
for (const t of expected) check('registry has ' + t, has(t));
check('registry all() >= 11', all().length >= 11);

// 2. Gate truth tables (direct evaluate).
function gateOut(type, inputs) {
  const comp = createComponent(type, 0, 0);
  const pins = normalizePins(defOf(comp).inputs);
  for (let i = 0; i < pins.length; i++) comp.in[i] = inputs[i] ? 1 : 0;
  defOf(comp).evaluate(comp);
  return comp.out[0];
}
check('AND 0,0=0', gateOut('AND',[0,0])===0);
check('AND 0,1=0', gateOut('AND',[0,1])===0);
check('AND 1,0=0', gateOut('AND',[1,0])===0);
check('AND 1,1=1', gateOut('AND',[1,1])===1);
check('OR 0,0=0', gateOut('OR',[0,0])===0);
check('OR 0,1=1', gateOut('OR',[0,1])===1);
check('OR 1,1=1', gateOut('OR',[1,1])===1);
check('NOT 0=1', gateOut('NOT',[0])===1);
check('NOT 1=0', gateOut('NOT',[1])===0);
check('NAND 1,1=0', gateOut('NAND',[1,1])===0);
check('NAND 0,1=1', gateOut('NAND',[0,1])===1);
check('NOR 0,0=1', gateOut('NOR',[0,0])===1);
check('NOR 1,0=0', gateOut('NOR',[1,0])===0);
check('XOR 0,0=0', gateOut('XOR',[0,0])===0);
check('XOR 1,0=1', gateOut('XOR',[1,0])===1);
check('XOR 1,1=0', gateOut('XOR',[1,1])===0);
check('XNOR 1,1=1', gateOut('XNOR',[1,1])===1);
check('XNOR 1,0=0', gateOut('XNOR',[1,0])===0);

// 3. Propagation: HIGH + SWITCH(1) -> AND -> LED.
{
  const c = new Circuit();
  const high = c.addComponent('HIGH', 0, 0);
  const sw = c.addComponent('SWITCH', 0, 100); sw.props.value = 1;
  const and = c.addComponent('AND', 200, 0);
  const led = c.addComponent('LED', 400, 0);
  c.connect(high.id, 0, and.id, 0);
  c.connect(sw.id, 0, and.id, 1);
  c.connect(and.id, 0, led.id, 0);
  const sim = new Simulator(c);
  const r = sim.settle();
  check('propagation settled', r.settled === true);
  check('AND output high', and.out[0] === 1);
  check('LED input high', led.in[0] === 1);
}

// 4. Switch toggle drives the LED.
{
  const c = new Circuit();
  const sw = c.addComponent('SWITCH', 0, 0);
  const led = c.addComponent('LED', 200, 0);
  c.connect(sw.id, 0, led.id, 0);
  const sim = new Simulator(c);
  sw.props.value = 0; sim.settle();
  check('switch off -> led low', led.in[0] === 0);
  sw.props.value = 1; sim.settle();
  check('switch on -> led high', led.in[0] === 1);
}

// 5. Half adder built from gates: Sum = XOR(A,B), Carry = AND(A,B).
{
  const c = new Circuit();
  const a = c.addComponent('SWITCH', 0, 0);
  const b = c.addComponent('SWITCH', 0, 100);
  const xor = c.addComponent('XOR', 200, 0);
  const and = c.addComponent('AND', 200, 100);
  const sumLed = c.addComponent('LED', 400, 0);
  const carryLed = c.addComponent('LED', 400, 100);
  c.connect(a.id,0,xor.id,0); c.connect(b.id,0,xor.id,1);
  c.connect(a.id,0,and.id,0); c.connect(b.id,0,and.id,1);
  c.connect(xor.id,0,sumLed.id,0); c.connect(and.id,0,carryLed.id,0);
  const sim = new Simulator(c);
  a.props.value = 1; b.props.value = 1; sim.settle();
  check('half adder 1+1: sum=0', sumLed.in[0]===0);
  check('half adder 1+1: carry=1', carryLed.in[0]===1);
  a.props.value = 0; b.props.value = 1; sim.settle();
  check('half adder 0+1: sum=1', sumLed.in[0]===1);
  check('half adder 0+1: carry=0', carryLed.in[0]===0);
}

// 6. Oscillation: three NOTs in a ring (odd inversion count) never settles.
{
  const c = new Circuit();
  const n1 = c.addComponent('NOT', 0, 0);
  const n2 = c.addComponent('NOT', 120, 0);
  const n3 = c.addComponent('NOT', 240, 0);
  c.connect(n1.id, 0, n2.id, 0);
  c.connect(n2.id, 0, n3.id, 0);
  c.connect(n3.id, 0, n1.id, 0);
  const sim = new Simulator(c);
  const r = sim.settle();
  check('ring oscillator not settled', r.settled === false);
  check('oscillating flag set', sim.oscillating === true);
}

// 7. Serialization round-trip preserves ids + topology + behaviour.
{
  const c = new Circuit();
  c.name = 'Test';
  const high = c.addComponent('HIGH', 10, 20);
  const led = c.addComponent('LED', 200, 40);
  c.connect(high.id, 0, led.id, 0);
  const json = toJson(c);
  check('toJson version', json.version === SCHEMA_VERSION);
  check('toJson component count', json.components.length === 2);
  check('toJson wire count', json.wires.length === 1);
  const c2 = fromJson(json);
  check('round-trip name', c2.name === 'Test');
  check('round-trip components', c2.components.size === 2);
  check('round-trip wires', c2.wires.length === 1);
  const ids1 = [...c.components.keys()].sort();
  const ids2 = [...c2.components.keys()].sort();
  check('round-trip ids preserved', JSON.stringify(ids1) === JSON.stringify(ids2));
  const sim = new Simulator(c2); sim.settle();
  const led2 = [...c2.components.values()].find((x) => x.type === 'LED');
  check('restored circuit propagates', led2.in[0] === 1);
}

// 8. Undo / redo.
{
  const c = new Circuit();
  const h = new History(c);
  h.edit(() => { c.addComponent('HIGH', 0, 0); });
  check('after add: 1 component', c.components.size === 1);
  check('canUndo', h.canUndo() === true);
  h.undo();
  check('after undo: 0 components', c.components.size === 0);
  check('canRedo', h.canRedo() === true);
  h.redo();
  check('after redo: 1 component', c.components.size === 1);

  const c2 = new Circuit();
  const h2 = new History(c2);
  h2.edit(() => {
    const a = c2.addComponent('HIGH', 0, 0);
    const b = c2.addComponent('LED', 100, 0);
    c2.connect(a.id, 0, b.id, 0);
  });
  check('circuit with wire', c2.wires.length === 1);
  h2.undo();
  check('undo removes wire + components', c2.wires.length === 0 && c2.components.size === 0);
}

// 9. Value helpers.
check('eq bit', eq(1,1) && eq(0,0) && !eq(1,0));
check('eq array', eq([1,0],[1,0]) && !eq([1,0],[0,1]));
check('isHigh', isHigh(1) && !isHigh(0) && !isHigh([1]));
check('format bit', format(1)==='1' && format(0)==='0');
check('defaultValue', defaultValue(1)===0 && Array.isArray(defaultValue(4)));

// 10. Connect validation.
{
  const c = new Circuit();
  const a = c.addComponent('HIGH',0,0);
  const b = c.addComponent('LED',100,0);
  check('connect ok', c.connect(a.id, 0, b.id, 0).ok === true);
  check('reconnect ok', c.connect(a.id, 0, b.id, 0).ok === true);
  check('still one wire', c.wires.length === 1);
  check('self connect rejected', c.connect(a.id, 0, a.id, 0).ok === false);
  check('bad output pin rejected', c.connect(a.id, 5, b.id, 0).ok === false);
}

// 11. Example circuits load from disk, settle and behave correctly.
{
  const halfData = JSON.parse(readFileSync(path.join(dir, 'examples', 'half-adder.json'), 'utf8'));
  const c = fromJson(halfData);
  const sim = new Simulator(c);
  const r = sim.settle();
  check('half-adder example loads', c.components.size === 6 && c.wires.length === 6);
  check('half-adder example settles', r.settled === true);
  c.getComponent('sw-a').props.value = 1;
  c.getComponent('sw-b').props.value = 1;
  sim.settle();
  check('half-adder example 1+1 sum=0', c.getComponent('led-sum').in[0] === 0);
  check('half-adder example 1+1 carry=1', c.getComponent('led-carry').in[0] === 1);
}
{
  const gatesData = JSON.parse(readFileSync(path.join(dir, 'examples', 'basic-gates.json'), 'utf8'));
  const c = fromJson(gatesData);
  const sim = new Simulator(c);
  const r = sim.settle();
  check('basic-gates example loads', c.components.size === 16 && c.wires.length === 20);
  check('basic-gates example settles', r.settled === true);
  // sw-a=1, sw-b=0 from the file.
  check('basic-gates NOT led off', c.getComponent('led-not').in[0] === 0);
  check('basic-gates XOR led on', c.getComponent('led-xor').in[0] === 1);
  check('basic-gates OR led on', c.getComponent('led-or').in[0] === 1);
  check('basic-gates AND led off', c.getComponent('led-and').in[0] === 0);
  check('basic-gates XNOR led off', c.getComponent('led-xnor').in[0] === 0);
}

// 12. Wiring: index.html has the DOM hooks main.js queries and links the modules.
{
  const html = readFileSync(path.join(dir, 'index.html'), 'utf8');
  const mainJs = readFileSync(path.join(dir, 'src', 'main.js'), 'utf8');
  for (const id of ['workspace-canvas', 'library', 'properties', 'toolbar', 'statusbar']) {
    check('index.html #' + id, html.includes('id="' + id + '"'));
  }
  check('index.html loads main.js as a module',
    html.includes('type="module"') && html.includes('/projects/logic-simulator/src/main.js'));
  check('index.html links global stylesheet', html.includes('/styles/stylesheet.css'));
  check('index.html links project stylesheet', html.includes('/projects/logic-simulator/styles/main.css'));
  const domIds = [...new Set([...mainJs.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]))];
  check('main.js queries some ids', domIds.length > 0);
  for (const id of domIds) {
    check('main.js #' + id + ' exists in index.html', html.includes('id="' + id + '"'));
  }
}

// 13. Every module imports cleanly (catches bad import paths / syntax).
{
  const modules = [
    '../src/core/value.js', '../src/core/registry.js', '../src/core/component.js',
    '../src/core/circuit.js', '../src/core/simulator.js', '../src/core/serializer.js',
    '../src/core/history.js', '../src/components/index.js', '../src/editor/camera.js',
    '../src/editor/renderer.js', '../src/editor/interactions.js', '../src/editor/library.js',
    '../src/editor/properties.js', '../src/ui/toolbar.js', '../src/ui/statusbar.js',
    '../src/ui/modal.js', '../src/main.js',
  ];
  let ok = true;
  for (const m of modules) {
    try { await import(m); }
    catch (e) { ok = false; console.log('      import failed: ' + m + ' -> ' + e.message); }
  }
  check('all modules import cleanly', ok);
}

console.log(failures === 0 ? 'All checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
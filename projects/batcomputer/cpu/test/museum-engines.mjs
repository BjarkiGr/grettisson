import { evalGate, truthTable, halfAdder, fullAdder, rippleAdd, nandAndCircuit, xorCircuit, halfAdderCircuit, rippleCircuit, CHALLENGES, outputsOf, setInputs } from '../logic-gates/js/engine.js';
import { Cache, runPattern, sequential, scattered, followData, createRam } from '../memory/js/engine.js';
import { addArrays, compareAdd, matmul, rasterize, makeScene, workloadCost } from '../gpu/js/engine.js';
import { createThermal, runUntil, dynamicPower, snapshot } from '../thermal/js/engine.js';
import { STAGES, SCALES, transistorState } from '../silicon/js/engine.js';
import { pipeline, interpret, parse } from '../code-to-silicon/js/engine.js';
import { createMachine, addPart, connect, validate, alu } from '../build-a-cpu/js/engine.js';
import { createProcessor, runWorkload } from '../benchmark/js/engine.js';
import { SCENARIOS } from '../experiments/js/engine.js';
import { COMPONENTS, SCENARIOS as PC } from '../computer/js/engine.js';
import { ERAS } from '../history/js/data.js';
import { LEVELS } from '../academy/js/data.js';
import { ALL_LABS } from '../shared/js/catalog.js';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

check('AND 1,1', evalGate('AND', [1, 1]) === 1);
check('XOR 1,0', evalGate('XOR', [1, 0]) === 1);
check('NOT 0', evalGate('NOT', [0]) === 1);
check('truth AND rows', truthTable('AND').length === 4);
check('half adder 1+1', halfAdder(1, 1).sum === 0 && halfAdder(1, 1).carry === 1);
check('full adder 1+1+1', fullAdder(1, 1, 1).sum === 1 && fullAdder(1, 1, 1).carry === 1);
check('ripple 5+3', rippleAdd(5, 3).total === 8);
check('ripple 15+1', rippleAdd(15, 1).total === 16);

const nand = nandAndCircuit();
check('NAND AND challenge', CHALLENGES[0].check(nand).ok);
const xor = xorCircuit();
setInputs(xor, [1, 0]);
check('XOR circuit', outputsOf(xor)[0] === 1);
const half = halfAdderCircuit();
check('half adder challenge', CHALLENGES[2].check(half).ok);
const ripple = rippleCircuit();
check('4-bit adder challenge', CHALLENGES[3].check(ripple).ok);

const cache = new Cache({ sets: 4, ways: 1, lineSize: 16, policy: 'LRU' });
const seq = runPattern(cache, sequential(8, 4));
check('sequential produces hits after first line fills', seq.some((row) => row.hit));
const cache2 = new Cache({ sets: 4, ways: 1, lineSize: 16, policy: 'FIFO' });
const rand = runPattern(cache2, scattered(24, 4096, 3));
check('scattered accesses recorded', rand.length === 24);
const follow = followData(12, { l1: false, l2: false, l3: false, ram: true, ssd: true });
check('follow stops at RAM', follow.foundAt === 'ram');
check('RAM init', createRam()[0] === 7);

const added = addArrays([1, 2], [3, 4]);
check('array add', added[0] === 4 && added[1] === 6);
const cmp = compareAdd(32, 8);
check('gpu fewer waves than cpu steps', cmp.gpuSteps < cmp.cpuSteps);
check('gpu sums match', cmp.result[0] === cmp.a[0] + cmp.b[0]);
const mm = matmul([[1, 2], [3, 4]], [[5, 6], [7, 8]]);
check('matmul', mm.C[0][0] === 19 && mm.C[1][1] === 50);
const frame = rasterize(makeScene(2, 32, 18), 32, 18);
check('raster produces pixels', frame.shaded.length > 0);
check('workload note', workloadCost({ resolution: 32, objects: 2, texture: 1, shading: 1, units: 8 }).time > 0);

check('power scales with V^2', dynamicPower(1, 2, 3) === 12);
const cool = createThermal({ load: 1, cooler: 'liquid', temperature: 40 });
const hot = createThermal({ load: 1, cooler: 'passive', temperature: 40 });
runUntil(cool, 8);
runUntil(hot, 8);
check('passive hotter than liquid', hot.temperature > cool.temperature);
const throttle = createThermal({ load: 1, cooler: 'passive', temperature: 88, threshold: 90 });
runUntil(throttle, 20);
check('throttle engages', throttle.throttled || snapshot(throttle).temperature >= 90);

check('12 manufacturing stages', STAGES.length === 12);
check('hair larger than feature', SCALES[0].metres > SCALES[2].metres);
check('NMOS on when gate high', transistorState(1, true).on === true);
check('PMOS on when gate low', transistorState(0, false).on === true);

check('interpret 5+3', interpret(parse('result = 5 + 3\nprint(result)')).output[0] === 8);
const pipe = pipeline('result = 5 + 3\nprint(result)');
check('cpu executes 5+3', pipe.executed.output[0] === 8);
const mul = pipeline('result = (5 + 3) * 2\nprint(result)');
check('cpu executes multiply', mul.executed.output[0] === 16);

check('ALU add', alu(5, 3, 'ADD').y === 8);
check('challenge 1 adder', validate(createMachine(), 1).ok);
const cpu = createMachine();
['REG', 'ALU', 'CU', 'PC', 'IR', 'MEM', 'IO', 'CLK', 'DBUS', 'ABUS'].forEach((type) => addPart(cpu, type, type));
connect(cpu, 'PC', 'ADDR', 'ABUS', 'D');
connect(cpu, 'ABUS', 'Q', 'MEM', 'ADDR');
connect(cpu, 'MEM', 'DOUT', 'IR', 'D');
connect(cpu, 'IR', 'OP', 'CU', 'IR');
connect(cpu, 'CLK', 'CLK', 'PC', 'CLK');
connect(cpu, 'ALU', 'Y', 'REG', 'D');
connect(cpu, 'REG', 'Q', 'ALU', 'A');
connect(cpu, 'REG', 'Q', 'IO', 'D');
check('challenge 5 wired CPU', validate(cpu, 5).ok);
check('bad wire rejected', connect(cpu, 'CLK', 'CLK', 'MEM', 'ADDR').ok === false);

const lean = runWorkload(createProcessor({ cores: 2, parallel: 2 }), 'serial');
const wide = runWorkload(createProcessor({ cores: 8, parallel: 16 }), 'parallel');
check('benchmark deterministic', runWorkload(createProcessor({ cores: 2, parallel: 2 }), 'serial').cycles === lean.cycles);
check('parallel model uses width', wide.cycles > 0);

check('9 everyday scenarios', SCENARIOS.length === 9);
check('computer parts', COMPONENTS.length >= 9);
check('boot scenario', PC.boot.length >= 4);
check('history eras', ERAS.length >= 10);
check('academy levels', LEVELS.length === 6);

for (const lab of ALL_LABS) {
  const rel = lab.href.replace('/projects/batcomputer/cpu/', '').replace(/\/$/, '') || 'index.html';
  const file = rel === 'index.html' || lab.href === '/projects/batcomputer/cpu/'
    ? path.join(root, 'index.html')
    : path.join(root, rel, 'index.html');
  check(`route exists ${lab.href}`, existsSync(file));
}

if (failures) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log('\nmuseum engines ok');

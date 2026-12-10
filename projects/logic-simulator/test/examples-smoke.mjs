// Verifies the generated example circuits load, settle and behave.
// Run: node projects/logic-simulator/test/examples-smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/components/index.js';
import { fromJson } from '../src/core/serializer.js';
import { Simulator } from '../src/core/simulator.js';
import { bitsToNum } from '../src/core/value.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
function check(name, ok) { console.log((ok ? 'PASS' : 'FAIL') + '  ' + name); if (!ok) failures++; }
function load(name) {
  return fromJson(JSON.parse(readFileSync(path.join(dir, 'examples', name), 'utf8')));
}
function byType(c, type) { for (const comp of c.components.values()) if (comp.type === type) return comp; return null; }

// 4-bit adder: A=5, B=3 -> Sum=8, Cout=0.
{
  const c = load('adder-4bit.json');
  const sim = new Simulator(c);
  sim.settle();
  const leds = [...c.components.values()].filter((x) => x.type === 'LED');
  const sumLeds = leds.filter((l) => l.y === 110).sort((a, b) => a.x - b.x);
  const coutLed = leds.find((l) => l.x === 850);
  const sum = sumLeds.reduce((acc, l, i) => acc | ((l.in[0] ? 1 : 0) << i), 0);
  check('adder has 4 sum LEDs + cout', sumLeds.length === 4 && !!coutLed);
  check('adder 5+3 -> sum 8', sum === 8);
  check('adder 5+3 -> cout 0', coutLed.in[0] === 0);
}

// 8-bit register: loads D=165 on a clock edge (EN=1, RST=0).
{
  const c = load('register-8bit.json');
  const sim = new Simulator(c);
  sim.settle();
  const out = byType(c, 'OUTPUT');
  check('register starts at 0', bitsToNum(out.in[0]) === 0);
  for (let i = 0; i < 8 && bitsToNum(out.in[0]) === 0; i++) sim.tick();
  check('register loads 165 on clock edge', bitsToNum(out.in[0]) === 165);
}

// RAM demo: writes 42 to address 5, reads it back.
{
  const c = load('ram-demo.json');
  const sim = new Simulator(c);
  sim.settle();
  const out = byType(c, 'OUTPUT');
  check('ram reads 0 before writing', bitsToNum(out.in[0]) === 0);
  for (let i = 0; i < 8 && bitsToNum(out.in[0]) === 0; i++) sim.tick();
  check('ram writes+reads 42', bitsToNum(out.in[0]) === 42);
}

console.log(failures === 0 ? 'All example checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
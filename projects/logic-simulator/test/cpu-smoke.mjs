// Verifies the 8-bit CPU example executes its program correctly.
// Run: node projects/logic-simulator/test/cpu-smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/components/index.js';
import { fromJson } from '../src/core/serializer.js';
import { Simulator } from '../src/core/simulator.js';
import { bitsToNum } from '../src/core/value.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const c = fromJson(JSON.parse(readFileSync(path.join(dir, 'examples', 'cpu-8bit.json'), 'utf8')));
const sim = new Simulator(c);
sim.settle();
for (let i = 0; i < 600; i++) sim.tick();

let failures = 0;
const check = (n, ok) => { console.log((ok ? 'PASS' : 'FAIL') + '  ' + n); if (!ok) failures++; };
const acc = c.getComponent('acc');
const ram = c.getComponent('ram');
check('CPU halts without oscillation', !sim.oscillating);
check('ACC counts down to 0', bitsToNum(acc.out[0]) === 0);
check('RAM[64] holds last stored value (1)', !!ram.state.mem && bitsToNum(ram.state.mem[64]) === 1);
console.log(failures === 0 ? 'All CPU checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
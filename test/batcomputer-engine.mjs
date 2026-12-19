import { createMachine } from '../projects/batcomputer/engine/machine.js';
import { assemble } from '../projects/batcomputer/engine/assembler.js';
import { compile } from '../projects/batcomputer/engine/batscript.js';
import { Batboard } from '../projects/batcomputer/engine/bus.js';
import { Ram } from '../projects/batcomputer/engine/memory.js';
import { Wayne32 } from '../projects/batcomputer/engine/cpu.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const bus = new Batboard();
const ram = new Ram();
bus.attach(ram, (addr) => addr >= 0x10000 && addr < 0x110000);
const cpu = new Wayne32(bus);
const program = assemble(`
  MOVI r1, 2
  MOVI r2, 3
  ADD r3, r1, r2
  LI r4, 0x00012000
  STORE r3, r4, 0
  HALT
`, 0x10000);
ram.load(program.bytes, 0);
cpu.boot(0x10000, 0x10f000);
cpu.run(20);
check('ADD writes register', cpu.gpr[3] === 5, `r3=${cpu.gpr[3]}`);
check('STORE writes RAM through BATBOARD', ram.read(0x12000) === 5);
check('BATBOARD recorded transactions', bus.recent(32).some((txn) => txn.dest === 'ram' && txn.op === 'write'));

const machine = createMachine();
machine.powerOn();
const boot = machine.runUntilDesktop();
machine.run(20000);
const start = machine.gpu.getPixel(6, 190);
const letter = machine.gpu.getPixel(20, 24);
check('BIOS reaches desktop stage', boot.stage === 4 && !boot.fault, JSON.stringify(boot));
check('kernel presents amber START control', start && start.hex === '#ffb020', start && start.hex);
check('desktop icon letters are visible', letter && letter.hex !== '#000000' && letter.hex !== '#16181c', letter && letter.hex);
check('framebuffer frame advanced', machine.gpu.frame > 0, `frame=${machine.gpu.frame}`);

const hello = compile('print "HELLO"\nlet a = 6\nlet b = 7\nprint a * b\n');
machine.spawn(hello.bytes);
machine.run(80000);
const text = machine.consoleText();
check('BATScript print reaches kernel console', text.includes('HELLO') && text.includes('42'), text || machine.fault || 'empty');

const bad = (() => {
  try { compile('let x = \n'); return false; } catch (err) { return /:\d+/.test(err.message); }
})();
check('BATScript reports line errors', bad);

console.log(failures === 0 ? '\nBATCOMPUTER engine checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

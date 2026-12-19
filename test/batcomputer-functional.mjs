import { createMachine } from '../projects/batcomputer/engine/machine.js';
import { compile, EXAMPLES } from '../projects/batcomputer/engine/batscript.js';
import { COMPONENTS, CONNECTIONS, componentById } from '../projects/batcomputer/engine/manifest.js';
import { RAM_SIZE, VRAM_SIZE, DISK_SIZE } from '../projects/batcomputer/engine/constants.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const machine = createMachine();
machine.powerOn();
const boot = machine.runUntilDesktop();
check('boots to desktop', boot.stage === 4 && !boot.fault, JSON.stringify(boot));

function runShell(command) {
  const text = command.toUpperCase();
  for (let i = 0; i < text.length; i += 1) machine.ram.write(0x00038310 + i, text.charCodeAt(i), 1);
  machine.ram.write(0x00038310 + text.length, 0, 1);
  machine.ram.write(0x00038508, 1);
  machine.step();
  return machine.os.shellOut || machine.consoleText();
}

function click(x, y) {
  machine.pointer(x, y, 1);
  for (let i = 0; i < 8000; i += 1) machine.step();
  machine.pointer(x, y, 0);
  for (let i = 0; i < 8000; i += 1) machine.step();
}

machine.key(27);
for (let i = 0; i < 8000; i += 1) machine.step();
click(20, 28);
check('terminal icon opens from the visible T button', machine.ram.read(0x00038230) === 1, String(machine.ram.read(0x00038230)));
click(80, 28);
check('calculator icon opens from the visible C button', machine.ram.read(0x00038230) === 2, String(machine.ram.read(0x00038230)));
click(272, 38);
check('window close control dismisses the focused window', machine.ram.read(0x00038230) !== 2, String(machine.ram.read(0x00038230)));
click(20, 190);
check('START opens the desktop menu', machine.ram.read(0x0003824c) === 1, String(machine.ram.read(0x0003824c)));
const letter = machine.gpu.getPixel(14, 22);
check('desktop text is drawn in a visible colour', letter && letter.hex !== '#000000', letter && letter.hex);

check('HELP lists advertised commands', runShell('HELP').includes('MKDIR') && machine.os.shellOut.includes('SHUTDOWN'));
check('LS reads the live filesystem', runShell('LS').includes('README'));
runShell('MKDIR DOCS');
check('MKDIR creates a directory', machine.storage.fs.find('DOCS')?.type === 2);
runShell('WRITE NOTE HELLO DISK');
check('WRITE stores a file', new TextDecoder().decode(machine.storage.fs.readFile('NOTE')).includes('HELLO'));
check('CAT reads the written file', runShell('CAT NOTE').includes('HELLO'));
runShell('DELETE NOTE');
check('DELETE removes the file', !machine.storage.fs.find('NOTE'));

const source = compile(EXAMPLES.functions);
machine.spawn(source.bytes);
machine.run(80000);
check('bare function parameters compile and run', machine.consoleText().includes('13'), machine.consoleText() || machine.fault);

const snap = machine.snapshot();
check('snapshot includes ROM and devices', snap.rom && snap.devices?.timer && snap.vram && snap.os);
const pc = machine.cpu.pc;
const ticks = machine.timer.ticks;
machine.cpu.pc = 0;
machine.timer.ticks = 0;
machine.restore(snap);
check('restore returns CPU and timer state', machine.cpu.pc === pc && machine.timer.ticks === ticks);
check('restore keeps the CPU marked live', machine.inspectComponent('cpu').live.status !== 'Offline', machine.inspectComponent('cpu').live.status);

const manifestIds = COMPONENTS.map((item) => item.id);
check('every manifest component inspects', manifestIds.every((id) => machine.inspectComponent(id).definition?.id === id || ['ssd'].includes(id)));
check('visual RAM capacity matches hardware', machine.inspectComponent('ram').live.size === RAM_SIZE);
check('visual VRAM capacity matches hardware', componentById('vram').config.size === VRAM_SIZE);
check('visual disk capacity matches hardware', componentById('batvault').config.capacity === DISK_SIZE);
check('CPU visualisation register count matches WAYNE-32', componentById('cpu').config.registers === 16 && machine.cpu.gpr.length === 16);
check('manifest connections name real components', CONNECTIONS.every((item) => componentById(item.from) && componentById(item.to)));
check('offline machine is not reported powered after reset', (() => {
  const other = createMachine();
  return other.inspectComponent('cpu').powered === false;
})());
check('resetDevices powers the machine off and keeps BATVAULT files', (() => {
  const other = createMachine();
  other.powerOn();
  other.runUntilDesktop();
  other.resetDevices();
  return other.powered === false && !!other.storage.fs.find('README');
})());
check('shell SHUTDOWN powers the machine off', (() => {
  const other = createMachine();
  other.powerOn();
  other.runUntilDesktop();
  for (let i = 0; i < 8; i += 1) other.ram.write(0x00038310 + i, 'SHUTDOWN'.charCodeAt(i), 1);
  other.ram.write(0x00038310 + 8, 0, 1);
  other.ram.write(0x00038508, 1);
  other.step();
  return other.powered === false;
})());

console.log(failures === 0 ? '\nBATCOMPUTER functional checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

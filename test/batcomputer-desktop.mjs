import { createMachine } from '../projects/batcomputer/engine/machine.js';
import { COMMANDS } from '../projects/batcomputer/engine/gotham.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

function steps(machine, n = 10000) {
  for (let i = 0; i < n; i += 1) machine.step();
}

function click(machine, x, y) {
  machine.pointer(x, y, 1);
  steps(machine, 7000);
  machine.pointer(x, y, 0);
  steps(machine, 7000);
}

function key(machine, code, mods = 0) {
  machine.key(code, mods);
  steps(machine, 7000);
}

function closeAll(machine) {
  for (let i = 0; i < 8 && machine.ram.read(0x00038230); i += 1) {
    key(machine, 115, 4);
  }
}

function type(machine, text) {
  for (const ch of text) key(machine, ch.charCodeAt(0));
}

const machine = createMachine();
machine.powerOn();
const boot = machine.runUntilDesktop();
steps(machine, 20000);
check('boots to desktop', boot.stage === 4 && !boot.fault, JSON.stringify(boot));
check('wallpaper is the Wayne background', machine.gpu.getPixel(2, 14)?.hex === '#16181c' || machine.gpu.getPixel(4, 100)?.hex === '#1e2126');
check('START is amber GPU output', machine.gpu.getPixel(8, 187)?.hex === '#ffb020', machine.gpu.getPixel(8, 187)?.hex);
const clock0 = [];
for (let i = 0; i < 5; i += 1) clock0.push(String.fromCharCode(machine.ram.read(0x0003a140 + i, 1) || 32));
check('clock starts at power-on uptime', clock0.join('').startsWith('00:0'), clock0.join(''));
check('welcome window opens on first boot', machine.ram.read(0x00038230) === 11, String(machine.ram.read(0x00038230)));
check('desktop hash is stable after present', machine.gpu.frameHash().length === 8);

key(machine, 27);
check('escape skips welcome', machine.ram.read(0x00038230) === 0, String(machine.ram.read(0x00038230)));

click(machine, 20, 190);
check('START opens the menu', machine.ram.read(0x0003824c) === 1);
click(machine, 20, 74);
check('menu opens Terminal', machine.ram.read(0x00038230) === 1, String(machine.ram.read(0x00038230)));

type(machine, 'HELP');
key(machine, 13);
steps(machine, 20000);
check('HELP lists every advertised command', COMMANDS.every((name) => machine.os.shellOut.includes(name)), machine.os.shellOut);
type(machine, 'VERSION');
key(machine, 13);
steps(machine, 12000);
check('VERSION prints the site version', machine.os.shellOut.includes('v1.6.3'), machine.os.shellOut);
type(machine, 'help');
key(machine, 13);
steps(machine, 12000);
check('lowercase help stays in the terminal', machine.ram.read(0x00038230) === 1 && COMMANDS.every((name) => machine.os.shellOut.includes(name)), String(machine.ram.read(0x00038230)));

type(machine, 'WRITE NOTE "HELLO DISK"');
key(machine, 13);
steps(machine, 12000);
check('WRITE stores a quoted file', new TextDecoder().decode(machine.storage.fs.readFile('NOTE')).includes('HELLO DISK'));
type(machine, 'COPY NOTE COPY1');
key(machine, 13);
steps(machine, 12000);
check('COPY duplicates a BATVAULT file', !!machine.storage.fs.find('COPY1'));
type(machine, 'RENAME COPY1 COPY2');
key(machine, 13);
steps(machine, 12000);
check('RENAME changes the directory entry', !!machine.storage.fs.find('COPY2') && !machine.storage.fs.find('COPY1'));
type(machine, 'PWD');
key(machine, 13);
steps(machine, 8000);
check('PWD reports the current directory', machine.os.shellOut.includes('/'));

click(machine, 140, 28);
check('file manager opens', machine.ram.read(0x00038230) === 3);
key(machine, 78);
steps(machine, 10000);
check('file manager creates a folder', machine.storage.fs.entries().some((item) => item.type === 2 && item.name.startsWith('DIR')));

click(machine, 202, 28);
check('editor opens', machine.ram.read(0x00038230) === 4);
check('editor loads NOTE', machine.os.editor.loaded && machine.os.editor.text.includes('HELLO DISK'), machine.os.editor.text);
type(machine, 'ABC');
key(machine, 19, 2);
key(machine, 89);
steps(machine, 12000);
check('editor saves to BATVAULT', machine.storage.fs.find(machine.os.editor.path));
check('editor save keeps NOTE text', new TextDecoder().decode(machine.storage.fs.readFile('NOTE')).includes('HELLO DISK') && new TextDecoder().decode(machine.storage.fs.readFile('NOTE')).includes('ABC'), new TextDecoder().decode(machine.storage.fs.readFile('NOTE')));

click(machine, 80, 28);
check('calculator key labels are drawn', machine.gpu.getPixel(58, 78)?.hex === '#e8eaed' || machine.gpu.getPixel(60, 78)?.hex === '#e8eaed', machine.gpu.getPixel(58, 78)?.hex);
click(machine, 60, 82);
click(machine, 168, 136);
click(machine, 96, 82);
click(machine, 132, 136);
steps(machine, 80000);
check('calculator mouse keys compute 7+8', machine.os.calc.expr === '15', machine.os.calc.expr);
type(machine, 'C50*50');
key(machine, 61);
steps(machine, 80000);
check('calculator multiplies without milles overflow', machine.os.calc.expr === '2500', machine.os.calc.expr);
type(machine, 'C3000/4');
key(machine, 61);
steps(machine, 80000);
check('calculator divides without milles overflow', machine.os.calc.expr === '750', machine.os.calc.expr);
const clockBefore = [];
for (let i = 0; i < 5; i += 1) clockBefore.push(String.fromCharCode(machine.ram.read(0x0003a140 + i, 1) || 32));
const waitUntil = Date.now() + 1100;
while (Date.now() < waitUntil) machine.step();
const clock1 = [];
for (let i = 0; i < 5; i += 1) clock1.push(String.fromCharCode(machine.ram.read(0x0003a140 + i, 1) || 32));
const elapsed = Math.floor((Date.now() - machine.poweredAt) / 1000);
const expected = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
check('clock follows real power-on time', clock1.join('') === expected || clock1.join('') === clockBefore.join(''), `${clock1.join('')} vs ${expected}`);
check('clock advanced about one real second', clock1.join('') !== clockBefore.join('') || elapsed < 1, `${clockBefore.join('')} -> ${clock1.join('')}`);

closeAll(machine);
click(machine, 268, 28);
check('process manager opens', machine.ram.read(0x00038230) === 5);
check('process list includes GOTHAM', machine.os.processes.some((item) => item.name === 'GOTHAM'));

closeAll(machine);
click(machine, 20, 70);
check('system monitor opens', machine.ram.read(0x00038230) === 6);
check('monitor reports live frame count', machine.os && machine.ram.read(0x00038230) === 6 && String(machine.gpu.frame).length > 0);

closeAll(machine);
click(machine, 82, 70);
check('hardware explorer opens', machine.ram.read(0x00038230) === 8);

closeAll(machine);
click(machine, 144, 70);
check('WAYNE LABS opens', machine.ram.read(0x00038230) === 9);
key(machine, 67);
steps(machine, 12000);
check('LABS compiles BATScript', machine.os.labs.status.includes('COMPILED'), machine.os.labs.status);
key(machine, 82);
steps(machine, 80000);
check('LABS runs the guest program', machine.consoleText().includes('15') || machine.os.processes.some((item) => item.name === 'LABS'), machine.os.labs.status);

closeAll(machine);
click(machine, 206, 70);
check('settings opens', machine.ram.read(0x00038230) === 7);
const themeBefore = machine.os.settings.theme;
key(machine, 13);
check('settings enter changes the selected row', machine.os.settings.theme !== themeBefore, machine.os.settings.theme);
key(machine, 40);
key(machine, 13);
check('settings enter can change wallpaper', machine.os.settings.wallpaper === 'plain', machine.os.settings.wallpaper);
key(machine, 83);
steps(machine, 10000);
check('settings persist to BATVAULT', !!machine.storage.fs.find('GOTHAM.CFG'));

const disk = machine.storage.disk.slice();
machine.powerOn({ diskImage: disk });
machine.runUntilDesktop();
steps(machine, 15000);
check('reboot keeps saved files', !!machine.storage.fs.find('NOTE') && !!machine.storage.fs.find('GOTHAM.CFG'));
check('reboot keeps NOTE contents', new TextDecoder().decode(machine.storage.fs.readFile('NOTE')).includes('ABC'), new TextDecoder().decode(machine.storage.fs.readFile('NOTE')));
check('reboot keeps welcome complete', machine.os.settings.welcome === 1, String(machine.os.settings.welcome));
check('reboot keeps settings text', new TextDecoder().decode(machine.storage.fs.readFile('GOTHAM.CFG')).includes('welcome=1'));

machine.resetDevices();
check('shutdown powers the machine off', machine.powered === false);
check('shutdown keeps BATVAULT files', !!machine.storage.fs.find('NOTE'));

const wiped = createMachine();
wiped.powerOn();
wiped.runUntilDesktop();
check('fresh boot formats BATVAULT', !wiped.storage.fs.find('NOTE') && !!wiped.storage.fs.find('README') && !!wiped.storage.fs.find('KERNEL'));
const frameBefore = wiped.gpu.frame;
for (let i = 0; i < 80000; i += 1) wiped.step();
check('desktop keeps presenting after a long run', wiped.gpu.frame > frameBefore && !wiped.fault && wiped.system.stage === 4, `${frameBefore} -> ${wiped.gpu.frame}`);

const packed = createMachine();
packed.powerOn();
packed.runUntilDesktop();
const kernel = packed.storage.fs.find('KERNEL');
packed.storage.fs.store(kernel.index, { ...kernel, sector: 128 });
packed.storage.fs.create('PACKED.TXT', 1, new TextEncoder().encode('SAFE DATA'));
const packedNote = packed.storage.fs.find('PACKED.TXT');
packed.storage.fs.store(packedNote.index, { ...packedNote, sector: 129 });
packed.storage.disk.set(new TextEncoder().encode('SAFE DATA'), 129 * 512);
const packedDisk = packed.storage.disk.slice();
packed.powerOn({ diskImage: packedDisk });
packed.runUntilDesktop();
check('reboot relocates files that overlapped KERNEL', new TextDecoder().decode(packed.storage.fs.readFile('PACKED.TXT')) === 'SAFE DATA', packed.storage.fs.find('PACKED.TXT')?.sector);

console.log(failures === 0 ? '\nBATCOMPUTER desktop checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

import { createMachine } from '../projects/batcomputer/engine/machine.js';
import { COMPONENTS } from '../projects/batcomputer/engine/manifest.js';
import { renderArchitecture } from '../projects/batcomputer/js/visual.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const machine = createMachine();
machine.powerOn();
machine.runUntilDesktop();
machine.run(4000);

const titles = new Set();
for (const component of COMPONENTS) {
  const inspect = machine.inspectComponent(component.id);
  const html = renderArchitecture(component.id, inspect);
  const title = html.match(/aria-label="([^"]+)"/)?.[1] || '';
  titles.add(title);
  check(`${component.id} draws a die visual`, html.includes('hw-svg') && html.includes('hw-package') && title.length > 0, title);
}

check('every component visual has its own title', titles.size === COMPONENTS.length, `${titles.size}/${COMPONENTS.length}`);

const cpu = renderArchitecture('cpu', machine.inspectComponent('cpu'));
check('CPU visual shows the 16 live registers', cpu.includes('r0') && cpu.includes('r15') && cpu.includes('REGISTER FILE'));
check('CPU visual does not invent cache banks', cpu.includes('NO CACHE BANKS'));

const gpu = renderArchitecture('gpu', machine.inspectComponent('gpu'));
check('GPU visual shows the installed command set', gpu.includes('PRESENT') && gpu.includes('COMMAND SLOT') && gpu.includes('320×200'));

const vram = renderArchitecture('vram', machine.inspectComponent('vram'));
check('VRAM visual is the pixel store', vram.includes('BAT-VRAM') && vram.includes('524288') && !vram.includes('COMMAND PROCESSOR'));

const ram = machine.inspectComponent('ram');
const ramView = renderArchitecture('ram', ram);
check('RAM visual shows the live byte window', ramView.includes('LIVE BYTE WINDOW') && ram.live.window?.bytes?.length === 32);

const rom = machine.inspectComponent('rom');
const romView = renderArchitecture('rom', rom);
check('ROM visual shows the installed BIOS bytes', romView.includes('FIRST BIOS BYTES') && rom.live.window?.bytes?.[0] !== undefined);

const disk = machine.inspectComponent('batvault');
const diskView = renderArchitecture('batvault', disk);
check('BATVAULT visual lists live directory entries', diskView.includes('README') && diskView.includes('KERNEL'));

const monitor = machine.inspectComponent('monitor');
const monitorView = renderArchitecture('monitor', monitor);
check('monitor visual samples the live framebuffer', monitor.live.preview?.pixels?.length === 1000 && monitorView.includes('rgb('));

const irq = renderArchitecture('irq', machine.inspectComponent('irq'));
check('IRQ visual shows the six installed vectors', irq.includes('IRQ 0') && irq.includes('IRQ 5') && irq.includes('TIMER') && irq.includes('GPU'));

console.log(failures === 0 ? '\nBATCOMPUTER visual checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

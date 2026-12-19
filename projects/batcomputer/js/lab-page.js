import { labById } from './catalog.js';
import { mountChrome } from './chrome.js';
import { getMachine, powerOn, bindMonitor } from './runtime.js';

const id = document.body.dataset.lab;
const lab = labById(id);
mountChrome(id);

const root = document.getElementById('lab-root');
if (!lab || !root) {
  if (root) root.innerHTML = '<p>Unknown laboratory.</p>';
} else {
  const exhibit = lab.exhibit
    ? `<p><a class="primary-link" href="${lab.exhibit}">Open the existing teaching exhibit</a></p>`
    : '';
  root.innerHTML = `
    <p class="kicker">Wayne Enterprises · Advanced Systems Division</p>
    <h1>${lab.title}</h1>
    <p class="lede">${lab.summary}</p>
    <div class="board-toolbar">
      <button type="button" id="lab-power">POWER ON BATCOMPUTER</button>
    </div>
    <canvas id="monitor" class="monitor" ${id === 'monitor' || id === 'display' || id === 'gpu' || id === 'os' ? '' : 'hidden'}></canvas>
    <section class="panel">
      <h2>Live machine</h2>
      <pre id="live" class="trace">Power on the machine to inspect this laboratory.</pre>
      ${exhibit}
      <p><a href="/projects/batcomputer/">Return to BATBOARD</a></p>
    </section>
  `;
  bindMonitor(document.getElementById('monitor'));
  const live = document.getElementById('live');
  async function refresh() {
    const machine = await getMachine();
    if (!machine.powered) {
      live.textContent = 'BATCOMPUTER is offline. POWER ON executes WAYNE BIOS on WAYNE-32.';
      return;
    }
    const view = inspectLab(id, machine);
    live.textContent = JSON.stringify(view, null, 2);
  }
  document.getElementById('lab-power').addEventListener('click', async () => {
    await powerOn();
    refresh();
  });
  setInterval(refresh, 500);
}

function inspectLab(id, machine) {
  if (id === 'gpu' || id === 'display' || id === 'monitor') {
    return { gpu: machine.gpu.inspect(), pixel: machine.gpu.getPixel(4, 192), frame: machine.gpu.frame };
  }
  if (id === 'memory') {
    return { ramReads: machine.ram.reads, ramWrites: machine.ram.writes, controller: machine.memory.inspect(), sample: machine.ram.read(0x30000) };
  }
  if (id === 'motherboard') return { bus: machine.bus.inspect(), recent: machine.bus.history.slice(-12) };
  if (id === 'storage') return { storage: machine.storage.inspect(), files: machine.storage.fs.entries() };
  if (id === 'audio') return machine.audio.inspect();
  if (id === 'network') return machine.network.inspect();
  if (id === 'thermal') return machine.power.inspect();
  if (id === 'os') return { stage: machine.system.stage, console: machine.consoleText(), cpu: machine.cpu.inspect().current };
  if (id === 'logic' || id === 'silicon') {
    return { note: 'Architectural teaching view of the live WAYNE-32 datapath.', cpu: machine.cpu.inspect() };
  }
  return machine.inspect();
}

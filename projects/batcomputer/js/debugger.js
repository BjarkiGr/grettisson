import { mountChrome } from './chrome.js';
import { powerOn, getMachine, bindMonitor } from './runtime.js';

mountChrome(document.body.dataset.lab || 'debugger');
const root = document.getElementById('lab-root');
const title = document.body.dataset.lab === 'simulator' ? 'BATSCAN simulator' : 'BATDEBUG';
root.innerHTML = `
  <p class="kicker">Wayne Enterprises</p>
  <h1>${title}</h1>
  <p class="lede">These views read the same running BATCOMPUTER. Pause freezes WAYNE-32. The signal list is the BATBOARD transaction log.</p>
  <div class="board-toolbar">
    <button type="button" id="power">POWER ON</button>
    <button type="button" id="pause">Pause</button>
    <button type="button" id="resume">Resume</button>
    <button type="button" id="step">Step instruction</button>
  </div>
  <canvas id="monitor" class="monitor"></canvas>
  <div class="studio-grid">
    <section class="panel"><h2>CPU</h2><pre id="cpu" class="trace"></pre></section>
    <section class="panel"><h2>Signal analyser</h2><pre id="bus" class="trace"></pre></section>
  </div>
`;
bindMonitor(document.getElementById('monitor'));

async function refresh() {
  const machine = await getMachine();
  const cpu = machine.cpu.inspect();
  document.getElementById('cpu').textContent = JSON.stringify({
    stage: machine.system.stage,
    pc: cpu.pc.toString(16),
    mode: cpu.mode,
    halted: cpu.halted,
    registers: cpu.registers,
    current: cpu.current
  }, null, 2);
  document.getElementById('bus').textContent = machine.bus.history.slice(-24).map((txn) =>
    `${txn.id} ${txn.source} ${txn.op} ${txn.dest} @${txn.addr.toString(16)} = ${txn.result}`
  ).join('\n');
}

document.getElementById('power').addEventListener('click', async () => { await powerOn(); refresh(); });
document.getElementById('pause').addEventListener('click', async () => { (await getMachine()).cpu.halted = true; refresh(); });
document.getElementById('resume').addEventListener('click', async () => {
  const machine = await powerOn();
  machine.cpu.halted = false;
  refresh();
});
document.getElementById('step').addEventListener('click', async () => {
  const machine = await getMachine();
  machine.cpu.halted = false;
  machine.step();
  machine.cpu.halted = true;
  refresh();
});
setInterval(refresh, 400);

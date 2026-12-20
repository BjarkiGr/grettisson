import { mountChrome } from './chrome.js';
import { powerOn, shutdown, getMachine, bindMonitor, bindPowerControls, bindHardReset } from './runtime.js';

mountChrome(document.body.dataset.lab || 'debugger');
const root = document.getElementById('lab-root');
const title = document.body.dataset.lab === 'simulator' ? 'BATSCAN simulator' : 'BATDEBUG';
root.innerHTML = `
  <p class="kicker">Wayne Enterprises</p>
  <h1>${title}</h1>
  <p class="lede">These views read the same running BATCOMPUTER. Pause freezes WAYNE-32. Selecting a register or bus endpoint highlights the matching laboratory.</p>
  <div class="board-toolbar">
    <button type="button" id="power" data-off-label="POWER ON" data-on-label="BATCOMPUTER IS ON">POWER ON</button>
    <button type="button" class="shutdown-btn" id="shutdown" disabled>SHUTDOWN</button>
    <button type="button" class="reset-btn" id="hard-reset">HARD RESET</button>
    <button type="button" id="pause">Pause</button>
    <button type="button" id="resume">Resume</button>
    <button type="button" id="step">Step instruction</button>
    <button type="button" id="save">Save state</button>
    <button type="button" id="load">Load state</button>
    <label>Breakpoint <input id="bp" placeholder="0x30000"></label>
    <button type="button" id="set-bp">Set breakpoint</button>
    <label>Watchpoint <input id="wp" placeholder="0x3a000"></label>
    <button type="button" id="set-wp">Set watchpoint</button>
    <label>Memory <input id="mem" value="0x30000"></label>
    <button type="button" id="read-mem">Inspect memory</button>
    <label>Filter <input id="filter" placeholder="cpu ram write"></label>
    <button type="button" id="trace">Export trace</button>
  </div>
  <canvas id="monitor" class="monitor"></canvas>
  <div class="studio-grid">
    <section class="panel"><h2>CPU</h2><div id="regs" class="reg-grid"></div><pre id="cpu" class="trace"></pre></section>
    <section class="panel"><h2>Signal analyser</h2><pre id="bus" class="trace"></pre></section>
    <section class="panel"><h2>Memory</h2><pre id="memory" class="trace"></pre></section>
    <section class="panel"><h2>Trace</h2><pre id="trace-out" class="trace"></pre></section>
  </div>
`;
bindMonitor(document.getElementById('monitor'));

function parseAddr(value) {
  return value.startsWith('0x') ? Number.parseInt(value, 16) : Number(value);
}

async function refresh() {
  const machine = await getMachine();
  const cpu = machine.state;
  document.getElementById('cpu').textContent = JSON.stringify({
    stage: cpu.stage,
    pc: (cpu.pc || 0).toString(16),
    mode: cpu.mode,
    halted: cpu.halted,
    current: cpu.current
  }, null, 2);
  document.getElementById('regs').innerHTML = (cpu.registers || []).map((value, i) =>
    `<button type="button" data-reg="${i}">r${i}<br>${(value >>> 0).toString(16)}</button>`
  ).join('');
  document.querySelectorAll('[data-reg]').forEach((button) => {
    button.addEventListener('click', () => {
      window.open('/projects/batcomputer/cpu-lab/', 'bat-lab-cpu', 'popup=yes,width=1100,height=820');
    });
  });
  const board = await machine.inspect('batboard');
  const filter = document.getElementById('filter').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const recent = board.live?.recent || [];
  document.getElementById('bus').textContent = recent
    .filter((txn) => filter.every((part) => JSON.stringify(txn).toLowerCase().includes(part)))
    .map((txn) => `${txn.id} ${txn.source} ${txn.op} ${txn.dest} @${txn.addr.toString(16)} = ${txn.result}`)
    .join('\n');
}

document.getElementById('power').addEventListener('click', async () => { await powerOn(); refresh(); });
document.getElementById('shutdown').addEventListener('click', async () => { await shutdown(); refresh(); });
bindPowerControls({
  onButton: document.getElementById('power'),
  offButton: document.getElementById('shutdown')
});
bindHardReset(document.getElementById('hard-reset'), refresh);
document.getElementById('pause').addEventListener('click', async () => { await (await getMachine()).pause(); refresh(); });
document.getElementById('resume').addEventListener('click', async () => { await powerOn(); refresh(); });
document.getElementById('step').addEventListener('click', async () => { await (await getMachine()).step(); refresh(); });
document.getElementById('save').addEventListener('click', async () => { await (await getMachine()).save(); refresh(); });
document.getElementById('load').addEventListener('click', async () => { await (await getMachine()).load(); refresh(); });
document.getElementById('set-bp').addEventListener('click', async () => {
  await (await getMachine()).setBreakpoint(parseAddr(document.getElementById('bp').value || '0'));
  refresh();
});
document.getElementById('set-wp').addEventListener('click', async () => {
  await (await getMachine()).setWatchpoint(parseAddr(document.getElementById('wp').value || '0'));
  refresh();
});
document.getElementById('read-mem').addEventListener('click', async () => {
  const dump = await (await getMachine()).inspectMemory(parseAddr(document.getElementById('mem').value || '0x30000'), 64);
  document.getElementById('memory').textContent = JSON.stringify({ addr: dump.addr, bytes: Array.from(dump.bytes) }, null, 2);
});
document.getElementById('trace').addEventListener('click', async () => {
  const machine = await getMachine();
  await machine.configure({ trace: true });
  const exported = await machine.exportTrace();
  document.getElementById('trace-out').textContent = (exported.trace || []).slice(-40).map((row) =>
    `${row.cycle} ${row.pc.toString(16)} ${row.text}`
  ).join('\n');
});
setInterval(refresh, 400);

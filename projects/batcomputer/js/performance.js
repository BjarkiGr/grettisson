import { mountChrome } from './chrome.js';
import { powerOn, shutdown, getMachine, bindMonitor, bindPowerControls, bindHardReset } from './runtime.js';
import { EVT } from '../engine/protocol.js';

mountChrome('performance');
bindMonitor(document.getElementById('monitor'));

const virtual = document.getElementById('virtual');
const host = document.getElementById('host');

function render(client) {
  const v = client.telemetry.virtual || {};
  const h = client.telemetry.host || {};
  const memory = performance.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : 'unavailable';
  virtual.innerHTML = `
    <div><dt>Instructions executed</dt><dd>${v.instructions || 0}</dd></div>
    <div><dt>Instructions per second</dt><dd>${v.instructionsPerSecond || 0}</dd></div>
    <div><dt>Simulated cycles</dt><dd>${v.cycles || 0}</dd></div>
    <div><dt>Transactions per second</dt><dd>${v.transactionsPerSecond || 0}</dd></div>
    <div><dt>Framebuffer frame</dt><dd>${v.frame || 0}</dd></div>
    <div><dt>Boot stage</dt><dd>${v.stage || 0}</dd></div>
  `;
  host.innerHTML = `
    <div><dt>Worker execution time</dt><dd>${h.workerBusyMs || 0} ms</dd></div>
    <div><dt>UI frame rate</dt><dd>${client.uiFps || 0}</dd></div>
    <div><dt>UI present time</dt><dd>${client.presentMs.toFixed(2)} ms</dd></div>
    <div><dt>Events waiting</dt><dd>${h.queueDepth || 0}</dd></div>
    <div><dt>History entries</dt><dd>${h.history || 0}</dd></div>
    <div><dt>Framebuffer update</dt><dd>${client.dirtyPixels || 0} px / ${client.frameBytes || 0} B</dd></div>
    <div><dt>Renderer backend</dt><dd>${client.backend}</dd></div>
    <div><dt>Host memory</dt><dd>${memory}</dd></div>
    <div><dt>Preset / batch</dt><dd>${h.preset || 'NORMAL'} / ${h.batch || 0}</dd></div>
  `;
}

document.getElementById('power').addEventListener('click', () => powerOn());
document.getElementById('shutdown').addEventListener('click', () => shutdown());
bindPowerControls({
  onButton: document.getElementById('power'),
  offButton: document.getElementById('shutdown')
});
bindHardReset(document.getElementById('hard-reset'));
document.getElementById('pause').addEventListener('click', async () => (await getMachine()).pause());
document.getElementById('resume').addEventListener('click', async () => (await getMachine()).resume());
document.getElementById('preset').addEventListener('change', async (event) => {
  (await getMachine()).configure({ preset: event.target.value });
});

getMachine().then((client) => {
  client.on(EVT.TELEMETRY, () => render(client));
  render(client);
});

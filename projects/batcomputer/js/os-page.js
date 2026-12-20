import { mountChrome } from './chrome.js';
import { getMachine, powerOn, shutdown, bindMonitor, bindPowerControls, bindHardReset } from './runtime.js';

mountChrome('os');
bindMonitor(document.getElementById('monitor'));

const live = document.getElementById('live-state');

async function refresh() {
  const machine = await getMachine();
  if (!machine.state.powered) {
    live.textContent = 'BATCOMPUTER is offline. POWER ON executes WAYNE BIOS, the bootloader, and the GOTHAM OS kernel.';
    return;
  }
  const inspect = await machine.inspect('system');
  live.textContent = JSON.stringify({
    stage: machine.state.stage,
    mode: machine.state.mode,
    pc: machine.state.pc,
    console: machine.state.console,
    app: machine.state.app,
    processes: inspect.os?.processes || machine.state.os?.processes,
    current: machine.state.current,
    fault: machine.state.fault
  }, null, 2);
}

document.getElementById('lab-power').addEventListener('click', async () => {
  await powerOn();
  refresh();
});
document.getElementById('lab-shutdown').addEventListener('click', async () => {
  await shutdown();
  refresh();
});
bindPowerControls({
  onButton: document.getElementById('lab-power'),
  offButton: document.getElementById('lab-shutdown')
});
bindHardReset(document.getElementById('lab-hard-reset'), refresh);

setInterval(refresh, 500);
refresh();

import { getClient, EVT } from './client.js';
import { saveState } from '../engine/persist.js';
import { createPresenter } from './present.js';

let audioCtx = null;
let lastTone = 0;

export async function getMachine() {
  const client = getClient();
  await client.ready;
  return client;
}

export function currentMachine() {
  return getClient();
}

export async function powerOn() {
  const client = getClient();
  await client.ready;
  if (!client.state.powered) await client.powerOn();
  else await client.resume();
  ensureAudio();
  return client;
}

export async function shutdown() {
  const client = getClient();
  await client.ready;
  if (client.state.powered) await client.powerOff();
  await client.saveDisk();
  await saveState('session', { powered: false, savedAt: Date.now() });
  return client;
}

export async function hardReset() {
  const client = getClient();
  await client.ready;
  await client.hardReset();
  ensureAudio();
  return client;
}

let persistBusy = false;

export async function persistMachine() {
  if (persistBusy) return;
  persistBusy = true;
  try {
    const client = getClient();
    await client.ready;
    if (client.state.powered) {
      await client.saveDisk();
      await saveState('session', { powered: true, savedAt: Date.now() });
    }
  } finally {
    persistBusy = false;
  }
}

export function bindHardReset(button, after) {
  if (!button) return;
  button.addEventListener('click', async () => {
    const ok = typeof confirm === 'function'
      ? confirm('Hard reset clears BATVAULT files and the local machine cache, then boots a fresh BATCOMPUTER. Continue?')
      : true;
    if (!ok) return;
    const client = await hardReset();
    after?.(client);
  });
}

export function bindPowerControls({ onButton, offButton, onPowered, onOffline } = {}) {
  const client = getClient();
  const apply = () => {
    const powered = !!client.state.powered;
    if (onButton) {
      const onLabel = onButton.dataset.onLabel || onButton.textContent;
      const offLabel = onButton.dataset.offLabel || onLabel;
      onButton.textContent = powered ? onLabel : offLabel;
    }
    if (offButton) offButton.disabled = !powered;
    if (powered) onPowered?.(client);
    else onOffline?.(client);
  };
  client.on(EVT.CPU_STATE_CHANGED, apply);
  client.ready.then(apply);
  return apply;
}

export function bindMonitor(canvas) {
  if (!canvas) return;
  const client = getClient();
  let presenter = null;
  createPresenter(canvas).then((created) => {
    presenter = created;
    client.backend = created.backend;
  });
  canvas.tabIndex = 0;
  const modsOf = (event) => (event.shiftKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.altKey ? 4 : 0) | (event.metaKey ? 8 : 0);
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * client.frameWidth / rect.width);
    const y = Math.floor((event.clientY - rect.top) * client.frameHeight / rect.height);
    return { x, y };
  };
  canvas.addEventListener('pointermove', (event) => {
    if (!client.state.powered) return;
    const { x, y } = point(event);
    client.pointer(x, y, event.buttons);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!client.state.powered) return;
    canvas.focus();
    canvas.classList.add('monitor-focus');
    const { x, y } = point(event);
    client.pointer(x, y, event.buttons || (event.button === 2 ? 2 : 1));
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!client.state.powered) return;
    const { x, y } = point(event);
    client.pointer(x, y, 0);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    if (!client.state.powered) return;
    event.preventDefault();
    const { x, y } = point(event);
    client.pointer(x, y, event.buttons, event.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    if (!client.state.powered) return;
    let code = 0;
    if (event.key === 'Enter') code = 13;
    else if (event.key === 'Backspace') code = 8;
    else if (event.key === 'Escape') code = 27;
    else if (event.key === 'Tab') code = 9;
    else if (event.key === 'ArrowLeft') code = 37;
    else if (event.key === 'ArrowUp') code = 38;
    else if (event.key === 'ArrowRight') code = 39;
    else if (event.key === 'ArrowDown') code = 40;
    else if (event.key === 'F1') code = 0xF1;
    else if (event.key === 'F4') code = 115;
    else if (event.key === 'Meta' || event.key === 'OS') code = 91;
    else if (event.ctrlKey && (event.key === 's' || event.key === 'S')) code = 19;
    else if (event.ctrlKey && (event.key === 'z' || event.key === 'Z')) code = 26;
    else if (event.key.length === 1) code = event.key.charCodeAt(0);
    if (!code) return;
    event.preventDefault();
    client.key(code, modsOf(event));
  });
  canvas.addEventListener('blur', () => canvas.classList.remove('monitor-focus'));

  let fpsStamp = performance.now();
  let fpsCount = 0;
  let paintedSerial = -1;
  const draw = () => {
    if (presenter && client.frame && client.frameSerial !== paintedSerial) {
      const start = performance.now();
      const region = paintedSerial < 0
        ? { x: 0, y: 0, w: client.frameWidth, h: client.frameHeight }
        : client.dirty;
      try {
        presenter.present(client.frame, client.frameWidth, client.frameHeight, region);
      } catch {
        presenter = createCanvasPresenterSafe(canvas);
        client.backend = presenter.backend;
        presenter.present(client.frame, client.frameWidth, client.frameHeight, region);
      }
      client.presentMs = performance.now() - start;
      client.presentedSerial = client.frameSerial;
      client.dirty = null;
      paintedSerial = client.frameSerial;
      client.uiFrames += 1;
      fpsCount += 1;
      const now = performance.now();
      if (now - fpsStamp >= 500) {
        client.uiFps = Math.round((fpsCount * 1000) / (now - fpsStamp));
        fpsCount = 0;
        fpsStamp = now;
      }
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

function createCanvasPresenterSafe(canvas) {
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch { ctx = null; }
  let image = null;
  return {
    backend: ctx ? 'Canvas2D' : 'none',
    present(pixels, width, height) {
      if (!ctx) return;
      if (canvas.width !== width || canvas.height !== height || !image) {
        canvas.width = width;
        canvas.height = height;
        image = ctx.createImageData(width, height);
      }
      image.data.set(pixels);
      ctx.putImageData(image, 0, 0);
    }
  };
}

export function bindDiagnostics(root) {
  if (!root) return;
  const client = getClient();
  const render = () => {
    const display = client.state.display || {};
    const mouse = display.mouse || client.state.mouse || {};
    const focusNames = ['Desktop', 'Terminal', 'Calculator', 'File Manager', 'Text Editor', 'Process Manager', 'System Monitor', 'Settings', 'Hardware Explorer', 'WAYNE LABS', 'Help', 'Welcome', 'Power'];
    root.innerHTML = `
      <details class="display-diag">
        <summary>Display diagnostics</summary>
        <div class="state-grid">
          <div><dt>CPU boot stage</dt><dd>${client.state.stage ?? 0}</dd></div>
          <div><dt>GPU initialisation</dt><dd>${display.gpu || (client.state.powered ? 'initialising' : 'offline')}</dd></div>
          <div><dt>Framebuffer status</dt><dd>${display.framebuffer || '320x200'} · ${display.framebufferHash || '--------'}</dd></div>
          <div><dt>Display controller</dt><dd>${display.display || 'waiting'}</dd></div>
          <div><dt>Last frame presented</dt><dd>${display.lastPresent || client.state.frame || 0}</dd></div>
          <div><dt>Renderer backend</dt><dd>${client.backend || 'none'}</dd></div>
          <div><dt>Mouse coordinates</dt><dd>${mouse.x ?? 0}, ${mouse.y ?? 0}</dd></div>
          <div><dt>Keyboard focus</dt><dd>${focusNames[display.focus || 0] || 'Desktop'}</dd></div>
          <div><dt>Worker connection</dt><dd>${client.shared ? 'SharedWorker batcomputer' : 'Dedicated worker'}</dd></div>
        </div>
      </details>
    `;
  };
  client.on(EVT.CPU_STATE_CHANGED, render);
  render();
}

export function bindDashboard(root) {
  if (!root) return;
  const client = getClient();
  const render = () => {
    const virtual = client.telemetry.virtual || {};
    const host = client.telemetry.host || {};
    root.innerHTML = `
      <div class="state-grid">
        <div><dt>Virtual instructions/s</dt><dd>${virtual.instructionsPerSecond || 0}</dd></div>
        <div><dt>Simulated cycles</dt><dd>${virtual.cycles || 0}</dd></div>
        <div><dt>Host worker time</dt><dd>${host.workerBusyMs || 0} ms</dd></div>
        <div><dt>UI present time</dt><dd>${client.presentMs.toFixed(2)} ms</dd></div>
        <div><dt>UI frame rate</dt><dd>${client.uiFps || 0}</dd></div>
        <div><dt>Transactions/s</dt><dd>${virtual.transactionsPerSecond || 0}</dd></div>
        <div><dt>Worker queue</dt><dd>${host.queueDepth || 0}</dd></div>
        <div><dt>Framebuffer bytes</dt><dd>${client.frameBytes || 0}</dd></div>
        <div><dt>Renderer</dt><dd>${client.backend}</dd></div>
        <div><dt>Preset</dt><dd>${host.preset || 'NORMAL'}</dd></div>
      </div>
    `;
  };
  client.on(EVT.TELEMETRY, render);
  render();
}

function ensureAudio() {
  if (!audioCtx && typeof AudioContext !== 'undefined') audioCtx = new AudioContext();
  audioCtx?.resume?.();
}

if (typeof document !== 'undefined') {
  window.addEventListener('pagehide', () => { persistMachine(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) persistMachine();
  });
  setInterval(() => { persistMachine(); }, 8000);
}

export { lastTone };

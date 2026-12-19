import { getClient, EVT } from './client.js';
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

export async function persistMachine() {
  const client = getClient();
  await client.ready;
  if (client.state.powered) await client.save();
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
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * client.frameWidth / rect.width);
    const y = Math.floor((event.clientY - rect.top) * client.frameHeight / rect.height);
    return { x, y };
  };
  canvas.addEventListener('pointermove', (event) => {
    if (!client.state.powered) return;
    const { x, y } = point(event);
    client.pointer(x, y, event.buttons & 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!client.state.powered) return;
    canvas.focus();
    const { x, y } = point(event);
    client.pointer(x, y, 1);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!client.state.powered) return;
    const { x, y } = point(event);
    client.pointer(x, y, 0);
  });
  canvas.addEventListener('keydown', (event) => {
    if (!client.state.powered) return;
    const code = event.key === 'Enter' ? 13 : event.key === 'Backspace' ? 8 : event.key.length === 1 ? event.key.toUpperCase().charCodeAt(0) : 0;
    if (!code) return;
    event.preventDefault();
    client.key(code);
  });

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
  setInterval(() => { persistMachine(); }, 2000);
}

export { lastTone };

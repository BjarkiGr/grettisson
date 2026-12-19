import { createMachine } from '../engine/machine.js';
import { loadState, saveState } from '../engine/persist.js';
import { FB_WIDTH, FB_HEIGHT } from '../engine/constants.js';

let machine = null;
let running = false;
let audioCtx = null;
let lastTone = 0;

export async function getMachine() {
  if (machine) return machine;
  machine = createMachine();
  const disk = await loadState('disk');
  if (disk && disk.length) machine.powerOn({ diskImage: Uint8Array.from(disk) });
  return machine;
}

export function currentMachine() {
  return machine;
}

export async function powerOn() {
  const current = await getMachine();
  if (!current.powered) {
    const disk = await loadState('disk');
    current.powerOn(disk && disk.length ? { diskImage: Uint8Array.from(disk) } : {});
  }
  startLoop();
  ensureAudio();
  return current;
}

export function startLoop() {
  if (running) return;
  running = true;
  const tick = () => {
    if (!running || !machine || !machine.powered) {
      running = false;
      return;
    }
    machine.run(machine.cpu.halted ? 0 : 2500);
    playQueuedTones();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export async function persistMachine() {
  if (!machine) return;
  await saveState('disk', Array.from(machine.storage.disk));
}

export function present(canvas) {
  if (!canvas || !machine) return;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(FB_WIDTH, FB_HEIGHT);
  image.data.set(machine.gpu.front);
  ctx.putImageData(image, 0, 0);
}

export function bindMonitor(canvas) {
  if (!canvas) return;
  canvas.width = FB_WIDTH;
  canvas.height = FB_HEIGHT;
  canvas.tabIndex = 0;
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * FB_WIDTH / rect.width);
    const y = Math.floor((event.clientY - rect.top) * FB_HEIGHT / rect.height);
    return { x, y };
  };
  canvas.addEventListener('pointermove', (event) => {
    if (!machine?.powered) return;
    const { x, y } = point(event);
    machine.pointer(x, y, event.buttons & 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!machine?.powered) return;
    canvas.focus();
    const { x, y } = point(event);
    machine.pointer(x, y, 1);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!machine?.powered) return;
    const { x, y } = point(event);
    machine.pointer(x, y, 0);
  });
  canvas.addEventListener('keydown', (event) => {
    if (!machine?.powered) return;
    const code = event.key === 'Enter' ? 13 : event.key === 'Backspace' ? 8 : event.key.length === 1 ? event.key.toUpperCase().charCodeAt(0) : 0;
    if (!code) return;
    event.preventDefault();
    machine.key(code);
  });
  const draw = () => {
    present(canvas);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

function ensureAudio() {
  if (!audioCtx && typeof AudioContext !== 'undefined') audioCtx = new AudioContext();
  audioCtx?.resume?.();
}

function playQueuedTones() {
  if (!audioCtx || !machine) return;
  const tone = machine.audio.queue[machine.audio.queue.length - 1];
  if (!tone || tone.cycle === lastTone) return;
  lastTone = tone.cycle;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = tone.waveform || 'square';
  osc.frequency.value = tone.frequency || 440;
  gain.gain.value = tone.volume || 0.05;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + (tone.duration || 80) / 1000);
}

window.addEventListener('pagehide', () => { persistMachine(); });

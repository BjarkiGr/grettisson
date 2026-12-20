import { CMD, EVT } from '../engine/protocol.js';
import { clearState, loadState, saveState } from '../engine/persist.js';

function unionDirty(current, next, width, height) {
  if (!next) return current || { x: 0, y: 0, w: width, h: height };
  if (!current) return next;
  const x = Math.min(current.x, next.x);
  const y = Math.min(current.y, next.y);
  const r = Math.max(current.x + current.w, next.x + next.w);
  const b = Math.max(current.y + current.h, next.y + next.h);
  return { x, y, w: r - x, h: b - y };
}

let client = null;

export function getClient() {
  if (!client) client = new MachineClient();
  return client;
}

export class MachineClient {
  constructor() {
    this.worker = null;
    this.port = null;
    this.shared = false;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.state = { powered: false, stage: 0, halted: true, registers: [] };
    this.devices = {};
    this.telemetry = { virtual: {}, host: {} };
    this.frame = null;
    this.frameWidth = 320;
    this.frameHeight = 200;
    this.dirty = null;
    this.dirtyPixels = 0;
    this.frameBytes = 0;
    this.frameSerial = 0;
    this.presentedSerial = 0;
    this.backend = 'none';
    this.uiFrames = 0;
    this.uiFps = 0;
    this.presentMs = 0;
    this.restarts = 0;
    this.ready = null;
    this.restart();
  }

  restart() {
    if (this.worker && !this.shared) this.worker.terminate();
    for (const pending of this.pending.values()) pending.reject(new Error('worker restarted'));
    this.pending.clear();
    if (typeof SharedWorker !== 'undefined') {
      try {
        this.shared = true;
        this.worker = new SharedWorker('/projects/batcomputer/engine/worker.js', { type: 'module', name: 'batcomputer' });
        this.port = this.worker.port;
        this.port.start();
        this.port.onmessage = (event) => this.onWorker(event.data);
        this.worker.onerror = (event) => this.onCrash(event);
      } catch {
        this.shared = false;
      }
    }
    if (!this.shared) {
      this.shared = false;
      this.worker = new Worker('/projects/batcomputer/engine/worker.js', { type: 'module' });
      this.port = this.worker;
      this.worker.onmessage = (event) => this.onWorker(event.data);
      this.worker.onerror = (event) => this.onCrash(event);
    }
    this.ready = this.attach();
  }

  onCrash(event) {
    this.emit(EVT.SYSTEM_ERROR, { message: event.message || 'worker error' });
    if (this.restarts < 3) {
      this.restarts += 1;
      this.restart();
    }
  }

  onWorker(message) {
    if (message?.event) {
      if (message.event === EVT.CPU_STATE_CHANGED) this.state = message.payload;
      if (message.event === EVT.DEVICE_STATE_CHANGED) this.devices = message.payload;
      if (message.event === EVT.TELEMETRY) this.telemetry = message.payload;
      if (message.event === EVT.GPU_FRAME_READY) this.applyFrame(message.payload);
      this.emit(message.event, message.payload);
      return;
    }
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    if (message.ok) pending.resolve(message.result);
    else pending.reject(new Error(message.error || 'worker command failed'));
  }

  applyFrame(payload) {
    const width = payload.width;
    const height = payload.height;
    const needed = width * height * 4;
    if (!this.frame || this.frame.length !== needed) {
      this.frame = new Uint8ClampedArray(needed);
      this.dirty = { x: 0, y: 0, w: width, h: height };
    }
    this.frameWidth = width;
    this.frameHeight = height;
    this.dirtyPixels = payload.dirty ? payload.dirty.w * payload.dirty.h : (payload.dirtyPixels || 0);
    this.frameBytes = payload.bytes || payload.pixels?.byteLength || 0;
    const incoming = payload.dirty || { x: 0, y: 0, w: width, h: height };
    if (payload.partial && payload.dirty && this.frame.length === needed) {
      const { x, y, w, h } = payload.dirty;
      for (let row = 0; row < h; row += 1) {
        const dest = ((y + row) * width + x) * 4;
        this.frame.set(payload.pixels.subarray(row * w * 4, (row + 1) * w * 4), dest);
      }
      this.dirty = unionDirty(this.dirty, incoming, width, height);
    } else if (payload.pixels) {
      this.frame.set(payload.pixels);
      this.dirty = unionDirty(this.dirty, incoming, width, height);
    }
    this.frameSerial += 1;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event).delete(fn);
  }

  emit(event, payload) {
    for (const fn of this.listeners.get(event) || []) fn(payload);
  }

  command(cmd, payload) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.port.postMessage({ id, cmd, payload });
    });
  }

  async attach() {
    const attached = await this.command(CMD.ATTACH);
    this.state = attached;
    if (attached.pixels) {
      this.applyFrame({
        width: attached.width,
        height: attached.height,
        pixels: attached.pixels,
        dirty: { x: 0, y: 0, w: attached.width, h: attached.height }
      });
    }
    if (!attached.powered) {
      const session = await loadState('session');
      if (session?.powered) {
        const disk = await loadState('disk');
        const payload = disk ? { disk: disk instanceof Uint8Array ? disk : Uint8Array.from(disk) } : {};
        await this.command(CMD.POWER_ON, payload);
        this.state = await this.command(CMD.ATTACH);
        if (this.state.pixels) {
          this.applyFrame({
            width: this.state.width,
            height: this.state.height,
            pixels: this.state.pixels,
            dirty: { x: 0, y: 0, w: this.state.width, h: this.state.height }
          });
        }
      }
    }
    return this.state;
  }

  async powerOn() {
    await this.ready;
    if (this.state.powered && !this.state.fault) {
      await saveState('session', { powered: true, savedAt: Date.now() });
      return this.command(CMD.RESUME);
    }
    const disk = await loadState('disk');
    const payload = disk ? { disk: disk instanceof Uint8Array ? disk : Uint8Array.from(disk) } : {};
    const result = await this.command(CMD.POWER_ON, payload);
    this.state = { ...this.state, ...result };
    await saveState('session', { powered: true, savedAt: Date.now() });
    return result;
  }

  async powerOff() {
    await this.ready;
    const result = await this.command(CMD.POWER_OFF);
    this.state = { ...this.state, ...result };
    await saveState('session', { powered: false, savedAt: Date.now() });
    return result;
  }

  async hardReset() {
    await this.ready;
    await clearState();
    try {
      const result = await this.command(CMD.HARD_RESET);
      this.state = { ...this.state, ...result };
      await this.saveDisk();
      await saveState('session', { powered: true, savedAt: Date.now() });
      return result;
    } catch (err) {
      this.restart();
      await this.ready;
      await clearState();
      const result = await this.command(CMD.HARD_RESET);
      this.state = { ...this.state, ...result };
      await this.saveDisk();
      await saveState('session', { powered: true, savedAt: Date.now() });
      return result;
    }
  }
  pause() { return this.command(CMD.PAUSE); }
  resume() { return this.command(CMD.RESUME); }
  step() { return this.command(CMD.STEP); }
  reset() { return this.command(CMD.RESET); }
  key(code, mods = 0) { return this.command(CMD.KEY, { code, mods }); }
  pointer(x, y, buttons, wheel = 0) { return this.command(CMD.POINTER, { x, y, buttons, wheel }); }
  inspect(id, extra = {}) { return this.command(CMD.INSPECT_COMPONENT, { id, ...extra }); }
  inspectMemory(addr, length) { return this.command(CMD.INSPECT_MEMORY, { addr, length }); }
  manifest() { return this.command(CMD.INSPECT_MANIFEST); }
  configure(payload) { return this.command(CMD.SET_CONFIGURATION, payload); }
  compileRun(source) { return this.command(CMD.COMPILE_RUN, { source }); }
  spawn(bytes) { return this.command(CMD.SPAWN, { bytes }); }
  setBreakpoint(addr, clear = false) { return this.command(CMD.SET_BREAKPOINT, { addr, clear }); }
  setWatchpoint(addr, clear = false) { return this.command(CMD.SET_WATCHPOINT, { addr, clear }); }
  exportTrace() { return this.command(CMD.EXPORT_TRACE); }

  async save() {
    const snap = await this.command(CMD.SAVE_STATE);
    await saveState('machine', snap);
    if (snap.disk) await saveState('disk', snap.disk);
    return snap;
  }

  async saveDisk() {
    const disk = await this.command(CMD.SAVE_DISK);
    if (disk) await saveState('disk', disk instanceof Uint8Array ? disk : Uint8Array.from(disk));
    return disk;
  }

  async load() {
    const snap = await loadState('machine');
    if (!snap) return null;
    return this.command(CMD.LOAD_STATE, snap);
  }

  terminate() {
    if (!this.shared) this.worker?.terminate();
    this.worker = null;
    this.port = null;
  }
}

export { CMD, EVT };

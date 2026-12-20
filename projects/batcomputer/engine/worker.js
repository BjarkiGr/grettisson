import { createMachine } from './machine.js';
import { compile } from './batscript.js';
import { CMD, EVT, PRESETS } from './protocol.js';

let machine = createMachine();
let running = false;
let presetName = 'NORMAL';
let preset = { ...PRESETS.NORMAL };
let timer = null;
let lastPublish = 0;
let hostBusyMs = 0;
let lastRetired = 0;
let lastTxn = 0;
let lastStamp = Date.now();
let queueDepth = 0;
const ports = new Set();

function applyPreset(name) {
  presetName = PRESETS[name] ? name : 'NORMAL';
  preset = { ...PRESETS[presetName] };
  machine.cpu.traceEnabled = preset.trace;
  machine.bus.recordEnabled = preset.recordBus;
}

function summary() {
  const cpu = machine.cpu;
  return {
    powered: machine.powered,
    fault: machine.fault,
    stage: machine.system.stage,
    running,
    preset: presetName,
    pc: cpu.pc,
    sp: cpu.sp,
    mode: cpu.mode,
    halted: cpu.halted,
    cycles: cpu.cycles,
    retired: cpu.retired,
    registers: Array.from(cpu.gpr),
    current: cpu.traceEnabled ? cpu.trace[cpu.trace.length - 1] || null : null,
    frame: machine.gpu.frame,
    width: machine.gpu.width,
    height: machine.gpu.height,
    console: machine.consoleText(),
    irqPending: machine.cpu.irqPending,
    app: machine.ram.read(0x00038230),
    os: machine.os,
    labRequest: machine.os?.labRequest || '',
    display: machine.displayDiagnostics(),
    gpu: machine.gpu.inspect(),
    mouse: machine.mouse.inspect(),
    keyboard: machine.keyboard.inspect()
  };
}

function telemetry() {
  const now = Date.now();
  const dt = Math.max(1, now - lastStamp);
  const retired = machine.cpu.retired;
  const txn = machine.bus.transactions;
  const virtualIps = Math.round(((retired - lastRetired) / dt) * 1000);
  const tps = Math.round(((txn - lastTxn) / dt) * 1000);
  lastRetired = retired;
  lastTxn = txn;
  lastStamp = now;
  return {
    virtual: {
      instructions: retired,
      cycles: machine.cpu.cycles,
      instructionsPerSecond: virtualIps,
      transactionsPerSecond: tps,
      frame: machine.gpu.frame,
      stage: machine.system.stage
    },
    host: {
      workerBusyMs: Number(hostBusyMs.toFixed(2)),
      queueDepth,
      history: machine.bus.histCount,
      preset: presetName,
      batch: preset.batch,
      clients: ports.size
    }
  };
}

function copyDirty(front, width, dirty) {
  const packed = new Uint8ClampedArray(dirty.w * dirty.h * 4);
  for (let row = 0; row < dirty.h; row += 1) {
    const src = ((dirty.y + row) * width + dirty.x) * 4;
    packed.set(front.subarray(src, src + dirty.w * 4), row * dirty.w * 4);
  }
  return packed;
}

function broadcast(message) {
  if (ports.size) {
    for (const port of ports) port.postMessage(message);
    return;
  }
  self.postMessage(message);
}

function publish(force = false) {
  const now = performance.now();
  const minGap = 1000 / preset.uiHz;
  if (!force && now - lastPublish < minGap) return;
  lastPublish = now;
  const dirty = machine.gpu.takeDirty();
  const width = machine.gpu.width;
  const height = machine.gpu.height;
  const area = width * height;
  const partial = !force && dirty.dirty && dirty.dirty.w * dirty.dirty.h < area / 2;
  const source = machine.gpu.frame ? machine.gpu.front : machine.gpu.back;
  const pixels = partial ? copyDirty(source, width, dirty.dirty) : source.slice();
  broadcast({
    event: EVT.GPU_FRAME_READY,
    payload: {
      width,
      height,
      frame: machine.gpu.frame,
      dirty: dirty.dirty,
      dirtyPixels: dirty.pixels,
      generation: dirty.generation,
      partial,
      bytes: pixels.byteLength,
      pixels
    }
  });
  broadcast({ event: EVT.CPU_STATE_CHANGED, payload: summary() });
  broadcast({
    event: EVT.DEVICE_STATE_CHANGED,
    payload: {
      gpu: machine.gpu.inspect(),
      storage: machine.storage.inspect(),
      power: machine.power.inspect(),
      keyboard: machine.keyboard.inspect(),
      mouse: machine.mouse.inspect(),
      timer: machine.timer.inspect(),
      irq: machine.irq.inspect(),
      dma: machine.dma.inspect(),
      last: machine.bus.recent(1)[0] || null
    }
  });
  if (preset.recordBus) {
    broadcast({
      event: EVT.MEMORY_TRANSACTION,
      payload: { recent: machine.bus.recent(8), transactions: machine.bus.transactions }
    });
  }
  broadcast({ event: EVT.TELEMETRY, payload: telemetry() });
  if (machine.fault) broadcast({ event: EVT.SYSTEM_ERROR, payload: { message: machine.fault } });
  if (machine.cpu.irqPending !== null) {
    broadcast({ event: EVT.INTERRUPT, payload: { vector: machine.cpu.irqPending } });
  }
}

function loop() {
  timer = null;
  if (!running || !machine.powered) return;
  const start = performance.now();
  const budgetEnd = start + preset.sliceMs;
  let executed = 0;
  while (executed < preset.batch && performance.now() < budgetEnd && machine.powered && !machine.cpu.halted) {
    machine.step();
    executed += 1;
  }
  hostBusyMs = performance.now() - start;
  publish(false);
  if (running && machine.powered && !machine.cpu.halted) {
    timer = setTimeout(loop, 0);
  } else {
    publish(true);
  }
}

function startLoop() {
  running = true;
  if (machine.cpu.halted && machine.powered) machine.cpu.halted = false;
  if (!timer) timer = setTimeout(loop, 0);
}

function stopLoop() {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
}

function reply(port, id, result) {
  const message = { id, ok: true, result };
  if (port) port.postMessage(message);
  else self.postMessage(message);
}

function fail(port, id, error) {
  const message = { id, ok: false, error: String(error.message || error) };
  if (port) port.postMessage(message);
  else self.postMessage(message);
  broadcast({ event: EVT.SYSTEM_ERROR, payload: { message: String(error.message || error) } });
}

function handle(port, data) {
  const { id, cmd, payload } = data || {};
  queueDepth += 1;
  try {
    switch (cmd) {
      case CMD.ATTACH: {
        if (machine.powered && running) startLoop();
        publish(true);
        reply(port, id, {
          ...summary(),
          pixels: machine.gpu.front.slice(),
          manifest: machine.hardwareManifest()
        });
        break;
      }
      case CMD.POWER_ON: {
        if (machine.powered && !machine.fault) {
          startLoop();
          publish(true);
          reply(port, id, summary());
          break;
        }
        stopLoop();
        machine = createMachine();
        applyPreset(presetName);
        const disk = payload?.disk ? Uint8Array.from(payload.disk) : null;
        machine.powerOn(disk ? { diskImage: disk } : {});
        machine.runUntilDesktop();
        startLoop();
        publish(true);
        reply(port, id, summary());
        break;
      }
      case CMD.POWER_OFF:
      case CMD.RESET: {
        stopLoop();
        machine.resetDevices();
        publish(true);
        reply(port, id, summary());
        break;
      }
      case CMD.HARD_RESET: {
        stopLoop();
        machine = createMachine();
        applyPreset(presetName);
        machine.powerOn();
        machine.runUntilDesktop();
        startLoop();
        publish(true);
        reply(port, id, summary());
        break;
      }
      case CMD.SAVE_DISK:
        reply(port, id, machine.storage.disk.slice());
        break;
      case CMD.RUN:
      case CMD.RESUME:
        startLoop();
        reply(port, id, summary());
        break;
      case CMD.PAUSE:
        stopLoop();
        machine.cpu.halted = true;
        publish(true);
        reply(port, id, summary());
        break;
      case CMD.STEP:
        stopLoop();
        machine.cpu.traceEnabled = true;
        machine.cpu.halted = false;
        machine.step();
        machine.cpu.halted = true;
        publish(true);
        reply(port, id, summary());
        break;
      case CMD.SAVE_STATE:
        reply(port, id, machine.snapshot());
        break;
      case CMD.LOAD_STATE:
        if (!machine.firmware) machine.installFirmware(payload?.disk);
        machine.restore(payload);
        if (machine.powered) startLoop();
        publish(true);
        reply(port, id, summary());
        break;
      case CMD.INSPECT_COMPONENT:
        reply(port, id, machine.inspectComponent(payload?.id || 'system'));
        break;
      case CMD.INSPECT_MEMORY:
        reply(port, id, machine.inspectMemory(payload?.addr || 0x10000, payload?.length || 64));
        break;
      case CMD.INSPECT_MANIFEST:
        reply(port, id, machine.hardwareManifest());
        break;
      case CMD.SET_CONFIGURATION:
        if (payload?.preset) applyPreset(payload.preset);
        if (payload?.batch) preset.batch = Math.max(1, payload.batch | 0);
        if (payload?.trace != null) machine.cpu.traceEnabled = !!payload.trace;
        if (payload?.width && payload?.height && !machine.powered) machine.gpu.setResolution(payload.width, payload.height);
        reply(port, id, { preset: presetName, batch: preset.batch, width: machine.gpu.width, height: machine.gpu.height });
        break;
      case CMD.SET_BREAKPOINT: {
        const addr = payload?.addr >>> 0;
        if (payload?.clear) machine.cpu.breakpoints.delete(addr);
        else machine.cpu.breakpoints.add(addr);
        reply(port, id, { breakpoints: [...machine.cpu.breakpoints] });
        break;
      }
      case CMD.SET_WATCHPOINT: {
        const addr = payload?.addr >>> 0;
        if (payload?.clear) machine.cpu.watchpoints.delete(addr);
        else machine.cpu.watchpoints.add(addr);
        reply(port, id, { watchpoints: [...machine.cpu.watchpoints] });
        break;
      }
      case CMD.KEY:
        machine.key(payload.code, payload.mods || 0);
        reply(port, id, { ok: true });
        break;
      case CMD.POINTER:
        machine.pointer(payload.x, payload.y, payload.buttons, payload.wheel || 0);
        reply(port, id, { ok: true });
        break;
      case CMD.SPAWN:
        machine.spawn(payload.bytes);
        machine.os.processes.push({
          pid: machine.os.nextPid++,
          name: payload.name || 'guest',
          state: 'running',
          bytes: payload.bytes.length
        });
        broadcast({ event: EVT.PROCESS_EVENT, payload: { kind: 'spawn', bytes: payload.bytes.length } });
        reply(port, id, summary());
        break;
      case CMD.COMPILE_RUN: {
        const compiled = compile(payload.source);
        if (!machine.powered) {
          machine.powerOn();
          machine.runUntilDesktop();
        }
        machine.spawn(compiled.bytes);
        machine.os.processes.push({
          pid: machine.os.nextPid++,
          name: 'batscript',
          state: 'running',
          bytes: compiled.bytes.length
        });
        startLoop();
        reply(port, id, {
          listing: compiled.listing,
          assembly: compiled.assembly,
          sourceMap: compiled.sourceMap,
          state: summary()
        });
        break;
      }
      case CMD.EXPORT_TRACE:
        reply(port, id, { trace: machine.cpu.trace.slice(), bus: machine.bus.exportHistory() });
        break;
      default:
        throw new Error(`unknown command ${cmd}`);
    }
  } catch (err) {
    fail(port, id, err);
  } finally {
    queueDepth = Math.max(0, queueDepth - 1);
  }
}

if (typeof self.onconnect !== 'undefined' || typeof SharedWorkerGlobalScope !== 'undefined') {
  self.onconnect = (event) => {
    const port = event.ports[0];
    ports.add(port);
    port.start();
    port.onmessage = (message) => handle(port, message.data);
  };
}

self.onmessage = (event) => handle(null, event.data);

applyPreset('NORMAL');

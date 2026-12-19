import {
  RAM_BASE, RAM_SIZE, ROM_SIZE, MMIO, STATUS, FLAG, inRange
} from './constants.js';
import { Batboard } from './bus.js';
import { Wayne32 } from './cpu.js';
import { Ram, Rom, MemoryController } from './memory.js';
import {
  InterruptController, DmaController, Timer, Keyboard, Mouse,
  AudioDevice, NetworkAdapter, PowerThermal
} from './devices.js';
import { Batvault } from './storage.js';
import { BatVision } from './gpu.js';
import { Component } from './component.js';
import { buildFirmware } from './firmware.js';
import { createOsState, serviceOs, noteGuestExit } from './gotham.js';
import { componentById, connectionsFor, manifest } from './manifest.js';

class SystemControl extends Component {
  constructor(machine) {
    super({ id: 'system', name: 'System control', type: 'system' });
    this.machine = machine;
    this.stage = 0;
  }

  reset() {
    super.reset();
    this.stage = 0;
  }

  read(addr) {
    const off = (addr >>> 0) - MMIO.SYSTEM;
    if (off === 0) return this.stage;
    if (off === 8) return this.machine.cpu.cycles >>> 0;
    return 0;
  }

  write(addr, value) {
    const off = (addr >>> 0) - MMIO.SYSTEM;
    if (off === 0) this.stage = value >>> 0;
    if (off === 4 && value) this.machine.cpu.flags |= FLAG.I;
  }
}

export class Machine {
  constructor() {
    this.bus = new Batboard();
    this.ram = new Ram();
    this.rom = new Rom();
    this.cpu = new Wayne32(this.bus);
    this.irq = new InterruptController(this.cpu);
    this.dma = new DmaController(this.bus);
    this.timer = new Timer(this.irq);
    this.keyboard = new Keyboard(this.irq);
    this.mouse = new Mouse(this.irq);
    this.audio = new AudioDevice();
    this.network = new NetworkAdapter();
    this.storage = new Batvault(this.irq);
    this.gpu = new BatVision(this.irq, this.ram);
    this.power = new PowerThermal();
    this.memory = new MemoryController(this.bus, { latency: 1 });
    this.system = new SystemControl(this);
    this.storage.machine = this;
    this.gpu.machine = this;
    this.powered = false;
    this.poweredAt = 0;
    this.fault = null;
    this.firmware = null;
    this.cycleBudget = 0;
    this.os = createOsState();
    this.wire();
  }

  wire() {
    const bus = this.bus;
    bus.attach(this.rom, (addr) => inRange(addr, 0, ROM_SIZE));
    bus.attach(this.ram, (addr) => inRange(addr, RAM_BASE, RAM_SIZE));
    bus.attach(this.gpu, (addr) => inRange(addr, MMIO.GPU, 0x1000));
    bus.attach(this.keyboard, (addr) => inRange(addr, MMIO.KEYBOARD, 0x1000));
    bus.attach(this.mouse, (addr) => inRange(addr, MMIO.MOUSE, 0x1000));
    bus.attach(this.timer, (addr) => inRange(addr, MMIO.TIMER, 0x1000));
    bus.attach(this.storage, (addr) => inRange(addr, MMIO.STORAGE, 0x1000));
    bus.attach(this.audio, (addr) => inRange(addr, MMIO.AUDIO, 0x1000));
    bus.attach(this.network, (addr) => inRange(addr, MMIO.NETWORK, 0x1000));
    bus.attach(this.irq, (addr) => inRange(addr, MMIO.IRQ, 0x1000));
    bus.attach(this.dma, (addr) => inRange(addr, MMIO.DMA, 0x1000));
    bus.attach(this.power, (addr) => inRange(addr, MMIO.POWER, 0x1000));
    bus.attach(this.system, (addr) => inRange(addr, MMIO.SYSTEM, 0x1000));
  }

  resetDevices() {
    this.bus.reset();
    this.cpu.reset();
    this.memory.reset();
    this.powered = false;
    this.poweredAt = 0;
    this.fault = null;
    this.os = createOsState();
  }

  installFirmware(diskImage) {
    this.firmware = buildFirmware();
    this.rom.load(this.firmware.bios.bytes, 0);
    if (diskImage) this.storage.disk.set(diskImage.subarray(0, this.storage.disk.length));
    else {
      this.storage.fs.format();
      const readme = new TextEncoder().encode('BATCOMPUTER guest volume\n');
      this.storage.fs.create('README', 1, readme);
      this.storage.fs.create('KERNEL', 1, this.firmware.kernel.bytes);
    }
    this.storage.disk.set(this.firmware.bootSector, 0);
    this.storage.disk.set(this.firmware.kernelImage, 512);
    const kernelEntry = this.storage.fs.find('KERNEL');
    if (kernelEntry) this.storage.fs.relocateOverlaps(kernelEntry.sector, this.firmware.kernelSectors);
    try { this.storage.fs.create('KERNEL', 1, this.firmware.kernel.bytes); } catch { /* keep the booted image even if the directory is full */ }
    this.cpu.setLineMap([
      ...this.firmware.bios.lineMap,
      ...this.firmware.boot.lineMap,
      ...this.firmware.kernel.lineMap
    ]);
  }

  powerOn({ diskImage } = {}) {
    this.resetDevices();
    this.installFirmware(diskImage);
    this.os = createOsState();
    this.powered = true;
    this.poweredAt = Date.now();
    this.cpu.boot(0, 0x00010f000);
    this.bus.status = STATUS.ACTIVE;
    return this.inspect();
  }

  step() {
    if (!this.powered || this.cpu.halted) return null;
    this.bus.cycle = this.cpu.cycles;
    try {
      const entry = this.cpu.step();
      const exitAt = 0x00038104 - 0x00010000;
      if (this.ram.data[exitAt] === 1) {
        this.cpu.sp = 0x00010f000;
        this.cpu.mode = 'supervisor';
        this.cpu.flags |= FLAG.S;
        this.ram.data[exitAt] = 0;
        noteGuestExit(this);
      }
      serviceOs(this);
      this.dma.tick();
      if (this.system.stage >= 3) {
        this.timer.tick(this.cpu.cycles);
        this.power.load = 0.4;
        this.power.gpuLoad = this.gpu.frame ? 0.3 : 0.1;
        this.power.tick();
      }
      this.memory.completed = this.ram.reads + this.ram.writes;
      return entry;
    } catch (err) {
      this.fault = String(err.message || err);
      this.cpu.halted = true;
      this.cpu.fail(this.fault);
      return null;
    }
  }

  run(count = 1000) {
    let n = 0;
    while (n < count && this.powered && !this.cpu.halted) {
      this.step();
      n += 1;
    }
    return n;
  }

  runUntilDesktop(limit = 400000) {
    let n = 0;
    while (n < limit && this.system.stage < 4 && !this.cpu.halted) {
      this.step();
      n += 1;
    }
    const presented = this.gpu.frame;
    while (n < limit && this.powered && !this.cpu.halted && this.gpu.frame === presented) {
      this.step();
      n += 1;
    }
    return { steps: n, stage: this.system.stage, fault: this.fault, frame: this.gpu.frame };
  }

  key(code, mods = 0) {
    this.keyboard.press(code, mods);
  }

  pointer(x, y, buttons, wheel = 0) {
    this.mouse.move(x, y, buttons, wheel);
  }

  spawn(bytes) {
    const image = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < image.length; i += 1) this.ram.write(0x00040000 + i, image[i], 1);
    this.ram.write(0x00038104, 0);
    this.ram.write(0x00038100, 1);
  }

  consoleText() {
    if (this.os?.guestOut) return this.os.guestOut;
    let text = '';
    for (let i = 0; i < 240; i += 1) {
      const ch = this.ram.read(0x0003a000 + i, 1);
      if (!ch) break;
      text += String.fromCharCode(ch);
    }
    return text;
  }

  snapshot() {
    return {
      version: 4,
      powered: this.powered,
      poweredAt: this.poweredAt || 0,
      fault: this.fault,
      stage: this.system.stage,
      cpu: {
        pc: this.cpu.pc,
        sp: this.cpu.sp,
        ir: this.cpu.ir,
        flags: this.cpu.flags,
        mode: this.cpu.mode,
        halted: this.cpu.halted,
        cycles: this.cpu.cycles,
        retired: this.cpu.retired,
        registers: Array.from(this.cpu.gpr),
        breakpoints: [...this.cpu.breakpoints],
        watchpoints: [...this.cpu.watchpoints],
        irqPending: this.cpu.irqPending,
        userBudget: this.cpu.userBudget
      },
      ram: this.ram.data.slice(),
      rom: this.rom.data.slice(),
      disk: this.storage.disk.slice(),
      front: this.gpu.front.slice(),
      back: this.gpu.back.slice(),
      vram: this.gpu.vram.slice(),
      gpu: {
        frame: this.gpu.frame,
        queue: this.gpu.queue.slice(),
        lastCommand: this.gpu.lastCommand,
        generation: this.gpu.generation
      },
      devices: {
        irq: { pending: this.irq.pending, mask: this.irq.mask, queue: this.irq.queue.slice() },
        dma: { jobs: this.dma.jobs.slice(), src: this.dma.src || 0, dst: this.dma.dst || 0, len: this.dma.len || 0 },
        timer: { ticks: this.timer.ticks, period: this.timer.period, enabled: this.timer.enabled },
        keyboard: { buffer: this.keyboard.buffer.slice() },
        mouse: { x: this.mouse.x, y: this.mouse.y, buttons: this.mouse.buttons },
        audio: { queue: this.audio.queue.slice() },
        network: { tx: this.network.tx.slice(), rx: this.network.rx.slice() },
        power: {
          load: this.power.load,
          gpuLoad: this.power.gpuLoad,
          cooler: this.power.cooler,
          temperature: this.power.temperature,
          throttled: this.power.throttled
        },
        memory: { completed: this.memory.completed, errors: this.memory.errors, queue: this.memory.queue.slice() },
        storage: { lba: this.storage.lba, count: this.storage.count, buffer: this.storage.buffer, activity: this.storage.activity.slice() }
      },
      os: {
        ...this.os,
        handles: { ...this.os.handles }
      },
      bus: { transactions: this.bus.transactions, cycle: this.bus.cycle }
    };
  }

  restore(snap) {
    if (!snap) return;
    if (!this.firmware) this.installFirmware(snap.disk);
    this.powered = !!snap.powered;
    this.poweredAt = snap.poweredAt || (this.powered ? Date.now() : 0);
    this.fault = snap.fault || null;
    this.system.stage = snap.stage || 0;
    if (snap.ram) this.ram.data.set(snap.ram);
    if (snap.rom) this.rom.data.set(snap.rom);
    if (snap.disk) this.storage.disk.set(snap.disk);
    if (snap.front) this.gpu.front.set(snap.front);
    if (snap.back) this.gpu.back.set(snap.back);
    if (snap.vram) this.gpu.vram.set(snap.vram);
    if (snap.gpu) {
      this.gpu.frame = snap.gpu.frame || 0;
      this.gpu.queue = snap.gpu.queue ? snap.gpu.queue.slice() : [];
      this.gpu.lastCommand = snap.gpu.lastCommand || null;
      this.gpu.generation = snap.gpu.generation || 0;
    }
    if (snap.cpu) {
      this.cpu.pc = snap.cpu.pc >>> 0;
      this.cpu.sp = snap.cpu.sp >>> 0;
      this.cpu.ir = snap.cpu.ir >>> 0;
      this.cpu.flags = snap.cpu.flags >>> 0;
      this.cpu.mode = snap.cpu.mode || 'supervisor';
      this.cpu.halted = !!snap.cpu.halted;
      this.cpu.cycles = snap.cpu.cycles || 0;
      this.cpu.retired = snap.cpu.retired || 0;
      this.cpu.irqPending = snap.cpu.irqPending ?? null;
      this.cpu.userBudget = snap.cpu.userBudget || 0;
      if (snap.cpu.registers) this.cpu.gpr.set(snap.cpu.registers);
      this.cpu.breakpoints = new Set(snap.cpu.breakpoints || []);
      this.cpu.watchpoints = new Set(snap.cpu.watchpoints || []);
    }
    const devices = snap.devices || {};
    if (devices.irq) {
      this.irq.pending = devices.irq.pending || 0;
      this.irq.mask = devices.irq.mask || 0;
      this.irq.queue = devices.irq.queue ? devices.irq.queue.slice() : [];
    }
    if (devices.dma) {
      this.dma.jobs = devices.dma.jobs ? devices.dma.jobs.slice() : [];
      this.dma.src = devices.dma.src || 0;
      this.dma.dst = devices.dma.dst || 0;
      this.dma.len = devices.dma.len || 0;
    }
    if (devices.timer) {
      this.timer.ticks = devices.timer.ticks || 0;
      this.timer.period = devices.timer.period || 100;
      this.timer.enabled = devices.timer.enabled !== false;
    }
    if (devices.keyboard) this.keyboard.buffer = devices.keyboard.buffer ? devices.keyboard.buffer.slice() : [];
    if (devices.mouse) {
      this.mouse.x = devices.mouse.x || 0;
      this.mouse.y = devices.mouse.y || 0;
      this.mouse.buttons = devices.mouse.buttons || 0;
    }
    if (devices.audio) this.audio.queue = devices.audio.queue ? devices.audio.queue.slice() : [];
    if (devices.network) {
      this.network.tx = devices.network.tx ? devices.network.tx.slice() : [];
      this.network.rx = devices.network.rx ? devices.network.rx.slice() : [];
    }
    if (devices.power) {
      this.power.load = devices.power.load || 0;
      this.power.gpuLoad = devices.power.gpuLoad || 0;
      this.power.cooler = devices.power.cooler ?? 0.6;
      this.power.temperature = devices.power.temperature ?? 32;
      this.power.throttled = !!devices.power.throttled;
    }
    if (devices.memory) {
      this.memory.completed = devices.memory.completed || 0;
      this.memory.errors = devices.memory.errors || 0;
      this.memory.queue = devices.memory.queue ? devices.memory.queue.slice() : [];
    }
    if (devices.storage) {
      this.storage.lba = devices.storage.lba || 0;
      this.storage.count = devices.storage.count || 1;
      this.storage.buffer = devices.storage.buffer || 0;
      this.storage.activity = devices.storage.activity ? devices.storage.activity.slice() : [];
    }
    if (snap.os) this.os = { ...createOsState(), ...snap.os, handles: { ...(snap.os.handles || {}) } };
    if (snap.bus) {
      this.bus.transactions = snap.bus.transactions || 0;
      this.bus.cycle = snap.bus.cycle || 0;
    }
    this.applyPowerStatus();
    this.gpu.markDirty(0, 0, this.gpu.width, this.gpu.height);
  }

  applyPowerStatus() {
    const live = this.powered && !this.fault;
    this.cpu.status = live ? (this.cpu.halted ? STATUS.IDLE : STATUS.ACTIVE) : STATUS.OFFLINE;
    this.bus.status = live ? STATUS.ACTIVE : STATUS.OFFLINE;
    this.gpu.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.ram.status = live ? STATUS.ACTIVE : STATUS.OFFLINE;
    this.rom.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.storage.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.memory.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.irq.status = live ? STATUS.ACTIVE : STATUS.OFFLINE;
    this.dma.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.timer.status = live ? STATUS.ACTIVE : STATUS.OFFLINE;
    this.keyboard.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.mouse.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.audio.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.network.status = live ? STATUS.IDLE : STATUS.OFFLINE;
    this.power.status = live ? STATUS.ACTIVE : STATUS.OFFLINE;
    this.system.status = live ? STATUS.IDLE : STATUS.OFFLINE;
  }

  inspectMemory(addr, length = 64) {
    const start = addr >>> 0;
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      const at = start + i;
      if (at >= 0x10000 && at < 0x110000) bytes[i] = this.ram.data[at - 0x10000];
      else if (at < 0x10000) bytes[i] = this.rom.data[at] || 0;
    }
    return { addr: start, bytes };
  }

  inspect() {
    return {
      powered: this.powered,
      fault: this.fault,
      stage: this.system.stage,
      cpu: this.cpu.inspect(),
      gpu: this.gpu.inspect(),
      storage: this.storage.inspect(),
      power: this.power.inspect(),
      bus: this.bus.inspect(),
      memory: this.memory.inspect(),
      keyboard: this.keyboard.inspect(),
      mouse: this.mouse.inspect(),
      audio: this.audio.inspect(),
      network: this.network.inspect(),
      timer: this.timer.inspect(),
      irq: this.irq.inspect(),
      dma: this.dma.inspect(),
      os: this.os,
      display: this.displayDiagnostics()
    };
  }

  displayDiagnostics() {
    const gpu = this.gpu.inspect();
    return {
      stage: this.system.stage,
      gpu: this.powered ? (this.gpu.frame ? 'ready' : 'initialising') : 'offline',
      framebuffer: `${this.gpu.width}x${this.gpu.height}`,
      framebufferHash: gpu.hash,
      display: this.gpu.frame ? 'presenting BAT-VISION front buffer' : 'waiting for first present',
      lastFrame: this.gpu.frame,
      lastPresent: this.gpu.lastPresent,
      queue: this.gpu.queue.length,
      lastCommand: this.gpu.lastCommand,
      mouse: { x: this.mouse.x, y: this.mouse.y, buttons: this.mouse.buttons },
      focus: this.powered ? this.ram.read(0x00038230) : 0,
      menu: this.powered ? this.ram.read(0x0003824c) : 0,
      openMask: this.powered ? this.ram.read(0x00038250) : 0
    };
  }

  inspectComponent(id) {
    const aliases = { ssd: 'batvault', motherboard: 'batboard', 'system-bus': 'batboard' };
    id = aliases[id] || id;
    const definition = componentById(id);
    const last = this.bus.recent(1)[0] || null;
    const liveMap = {
      cpu: () => this.cpu.inspect(),
      gpu: () => ({ ...this.gpu.inspect(), preview: this.gpu.preview() }),
      ram: () => this.ram.inspect(),
      rom: () => this.rom.inspect(),
      batvault: () => ({ ...this.storage.inspect(), files: this.storage.fs.entries() }),
      vram: () => ({ id: 'vram', name: 'BAT-VRAM', size: this.gpu.vram.length, vram: this.gpu.vram.length, frame: this.gpu.frame, lastCommand: this.gpu.lastCommand, width: this.gpu.width, height: this.gpu.height }),
      framebuffer: () => ({ id: 'framebuffer', width: this.gpu.width, height: this.gpu.height, frame: this.gpu.frame, bytes: this.gpu.front.length, backBytes: this.gpu.back.length, vram: this.gpu.vram.length, hash: this.gpu.frameHash(), preview: this.gpu.preview() }),
      'memory-controller': () => this.memory.inspect(),
      dma: () => this.dma.inspect(),
      irq: () => this.irq.inspect(),
      batboard: () => ({ ...this.bus.inspect(), recent: this.bus.recent(24) }),
      'address-bus': () => ({ id: 'address-bus', lastAddr: last?.addr ?? null, lastDest: last?.dest ?? null, lastSource: last?.source ?? null }),
      'data-bus': () => ({ id: 'data-bus', lastPayload: last?.payload ?? null, lastResult: last?.result ?? null, lastSize: last?.size ?? null }),
      'control-bus': () => ({ id: 'control-bus', lastOp: last?.op ?? null, lastSource: last?.source ?? null, lastDest: last?.dest ?? null }),
      clock: () => ({ id: 'clock', cycles: this.cpu.cycles, retired: this.cpu.retired, unit: 'instruction-step' }),
      'bus-controller': () => ({ ...this.bus.inspect(), routes: this.bus.routes.map((route) => route.device.id) }),
      monitor: () => ({ id: 'monitor', width: this.gpu.width, height: this.gpu.height, frame: this.gpu.frame, vram: this.gpu.vram.length, hash: this.gpu.frameHash(), preview: this.gpu.preview() }),
      'display-controller': () => ({ id: 'display-controller', width: this.gpu.width, height: this.gpu.height, frame: this.gpu.frame, lastPresent: this.gpu.lastPresent, vram: this.gpu.vram.length, source: 'BAT-VISION front buffer', hash: this.gpu.frameHash(), preview: this.gpu.preview() }),
      keyboard: () => this.keyboard.inspect(),
      mouse: () => this.mouse.inspect(),
      audio: () => this.audio.inspect(),
      network: () => this.network.inspect(),
      'storage-controller': () => ({ id: 'storage-controller', lba: this.storage.lba, count: this.storage.count, buffer: this.storage.buffer, busy: this.storage.busy, activity: this.storage.activity.slice(-8) }),
      timer: () => this.timer.inspect(),
      power: () => this.power.inspect(),
      cooling: () => this.power.inspect(),
      fan: () => ({ id: 'fan', cooler: this.power.cooler, source: 'PowerThermal.cooler', simulated: true }),
      thermal: () => this.power.inspect(),
      system: () => ({ ...this.system.inspect(), stage: this.system.stage, cycles: this.cpu.cycles })
    };
    const live = (liveMap[id] || liveMap.system)();
    if (live && live.status === STATUS.OFFLINE && this.powered && !this.fault) live.status = STATUS.IDLE;
    if (live && !live.status) live.status = this.powered && !this.fault ? STATUS.IDLE : STATUS.OFFLINE;
    return {
      definition,
      connections: connectionsFor(id),
      live,
      powered: this.powered,
      fault: this.fault,
      lastTransaction: last,
      os: this.os
    };
  }

  hardwareManifest() {
    return manifest();
  }
}

export function createMachine() {
  return new Machine();
}

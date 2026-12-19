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
    this.fault = null;
    this.firmware = null;
    this.cycleBudget = 0;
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
    this.fault = null;
  }

  installFirmware(diskImage) {
    this.firmware = buildFirmware();
    this.rom.load(this.firmware.bios.bytes, 0);
    if (diskImage) this.storage.disk.set(diskImage.subarray(0, this.storage.disk.length));
    else {
      this.storage.fs.format();
      this.storage.disk.set(this.firmware.bootSector, 0);
      this.storage.disk.set(this.firmware.kernelImage, 512);
      const readme = new TextEncoder().encode('BATCOMPUTER guest volume\n');
      this.storage.fs.create('README', 1, readme);
      this.storage.fs.create('KERNEL', 1, this.firmware.kernel.bytes);
    }
    this.cpu.setLineMap([
      ...this.firmware.bios.lineMap,
      ...this.firmware.boot.lineMap,
      ...this.firmware.kernel.lineMap
    ]);
  }

  powerOn({ diskImage } = {}) {
    this.resetDevices();
    this.installFirmware(diskImage);
    this.powered = true;
    this.cpu.boot(0, 0x00010f000);
    this.bus.status = STATUS.ACTIVE;
    return this.inspect();
  }

  step() {
    if (!this.powered || this.cpu.halted) return null;
    this.bus.cycle = this.cpu.cycles;
    try {
      const entry = this.cpu.step();
      if (this.ram.read(0x00038104) === 1) {
        this.cpu.sp = 0x00010f000;
        this.cpu.mode = 'supervisor';
        this.cpu.flags |= FLAG.S;
        this.ram.write(0x00038104, 0);
      }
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
    return { steps: n, stage: this.system.stage, fault: this.fault };
  }

  key(code) {
    this.keyboard.press(code);
  }

  pointer(x, y, buttons) {
    this.mouse.move(x, y, buttons);
  }

  spawn(bytes) {
    const image = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < image.length; i += 1) this.ram.write(0x00040000 + i, image[i], 1);
    this.ram.write(0x00038104, 0);
    this.ram.write(0x00038100, 1);
  }

  consoleText() {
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
      powered: this.powered,
      stage: this.system.stage,
      cpu: this.cpu.inspect(),
      ram: Array.from(this.ram.data),
      disk: Array.from(this.storage.disk),
      front: Array.from(this.gpu.front),
      back: Array.from(this.gpu.back)
    };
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
      dma: this.dma.inspect()
    };
  }
}

export function createMachine() {
  return new Machine();
}

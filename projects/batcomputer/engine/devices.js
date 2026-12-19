import { STATUS, MMIO, IRQ, SECTOR_SIZE } from './constants.js';
import { Component } from './component.js';

function local(addr, base) {
  return (addr >>> 0) - base;
}

export class InterruptController extends Component {
  constructor(cpu) {
    super({ id: 'irq', name: 'Interrupt controller', type: 'controller' });
    this.cpu = cpu;
    this.pending = 0;
    this.mask = 0;
    this.queue = [];
  }

  reset() {
    super.reset();
    this.pending = 0;
    this.mask = 0;
    this.queue = [];
  }

  raise(vector, source) {
    this.pending |= 1 << vector;
    this.queue.push({ vector, source, cycle: this.cpu?.cycles || 0 });
    if (this.queue.length > 256) this.queue.shift();
    if ((this.mask & (1 << vector)) === 0) this.cpu?.requestIrq(vector);
    this.status = STATUS.ACTIVE;
  }

  read(addr) {
    const off = local(addr, MMIO.IRQ);
    if (off === 0) return this.pending;
    if (off === 4) return this.mask;
    return 0;
  }

  write(addr, value) {
    const off = local(addr, MMIO.IRQ);
    if (off === 0) this.pending &= ~(value >>> 0);
    if (off === 4) this.mask = value >>> 0;
  }

  inspect() {
    return { ...super.inspect(), pending: this.pending, queue: this.queue.slice(-16) };
  }
}

export class DmaController extends Component {
  constructor(bus) {
    super({ id: 'dma', name: 'DMA controller', type: 'controller' });
    this.bus = bus;
    this.jobs = [];
  }

  reset() {
    super.reset();
    this.jobs = [];
  }

  start({ source, dest, bytes, from, to }) {
    const job = { id: this.jobs.length + 1, source, dest, bytes, moved: 0, from, to, done: false };
    this.jobs.push(job);
    this.status = STATUS.ACTIVE;
    return job;
  }

  read(addr) {
    const off = (addr >>> 0) - 0x00f08000;
    if (off === 0) return this.src || 0;
    if (off === 4) return this.dst || 0;
    if (off === 8) return this.len || 0;
    if (off === 16) return this.jobs.some((job) => !job.done) ? 0 : 1;
    return 0;
  }

  write(addr, value) {
    const off = (addr >>> 0) - 0x00f08000;
    if (off === 0) this.src = value >>> 0;
    if (off === 4) this.dst = value >>> 0;
    if (off === 8) this.len = value >>> 0;
    if (off === 12 && value) this.start({ source: 'dma', dest: 'ram', bytes: this.len || 0, from: this.src || 0, to: this.dst || 0 });
  }

  tick() {
    const job = this.jobs.find((item) => !item.done);
    if (!job) {
      this.status = STATUS.IDLE;
      return;
    }
    const chunk = Math.min(64, job.bytes - job.moved);
    for (let i = 0; i < chunk; i += 1) {
      const byte = this.bus.transact({
        source: 'dma',
        op: 'read',
        addr: job.from + job.moved + i,
        size: 1
      }).result & 0xff;
      this.bus.transact({
        source: 'dma',
        op: 'write',
        addr: job.to + job.moved + i,
        payload: byte,
        size: 1
      });
    }
    job.moved += chunk;
    if (job.moved >= job.bytes) {
      job.done = true;
      this.status = STATUS.IDLE;
    }
  }

  inspect() {
    return { ...super.inspect(), jobs: this.jobs.slice(-8), src: this.src || 0, dst: this.dst || 0, len: this.len || 0, busy: this.jobs.some((job) => !job.done) };
  }
}

export class Timer extends Component {
  constructor(irq) {
    super({ id: 'timer', name: 'Timer', type: 'timer' });
    this.irq = irq;
    this.ticks = 0;
    this.period = 100;
    this.enabled = true;
  }

  reset() {
    super.reset();
    this.ticks = 0;
  }

  tick(cycle) {
    if (!this.enabled) return;
    this.ticks += 1;
    if (this.ticks % this.period === 0) this.irq.raise(IRQ.TIMER, 'timer');
    this.status = STATUS.ACTIVE;
    return cycle;
  }

  read(addr) {
    const off = local(addr, MMIO.TIMER);
    if (off === 0) return this.ticks >>> 0;
    if (off === 4) return this.period;
    return 0;
  }

  write(addr, value) {
    const off = local(addr, MMIO.TIMER);
    if (off === 4) this.period = Math.max(1, value >>> 0);
    if (off === 8) this.enabled = value !== 0;
  }

  inspect() {
    return { ...super.inspect(), ticks: this.ticks, period: this.period, enabled: this.enabled };
  }
}

export class Keyboard extends Component {
  constructor(irq) {
    super({ id: 'keyboard', name: 'Keyboard', type: 'input' });
    this.irq = irq;
    this.buffer = [];
    this.last = 0;
    this.mods = 0;
  }

  reset() {
    super.reset();
    this.buffer = [];
    this.last = 0;
    this.mods = 0;
  }

  press(code, mods = 0) {
    this.last = code & 0xff;
    this.mods = mods & 0xff;
    this.buffer.push(this.last);
    if (this.buffer.length > 64) this.buffer.shift();
    this.irq.raise(IRQ.KEYBOARD, 'keyboard');
    this.status = STATUS.ACTIVE;
  }

  read(addr) {
    const off = local(addr, MMIO.KEYBOARD);
    if (off === 0) return this.buffer.length;
    if (off === 4) return this.buffer.shift() || 0;
    if (off === 8) return this.mods || 0;
    return 0;
  }

  write() {}

  inspect() {
    return { ...super.inspect(), buffered: this.buffer.length, buffer: this.buffer.slice(0, 16), last: this.last, mods: this.mods || 0, capacity: 64 };
  }
}

export class Mouse extends Component {
  constructor(irq) {
    super({ id: 'mouse', name: 'Mouse', type: 'input' });
    this.irq = irq;
    this.x = 0;
    this.y = 0;
    this.buttons = 0;
    this.wheel = 0;
    this.pulse = 0;
  }

  reset() {
    super.reset();
    this.x = 0;
    this.y = 0;
    this.buttons = 0;
    this.wheel = 0;
    this.pulse = 0;
  }

  move(x, y, buttons, wheel = 0) {
    const next = buttons | 0;
    if ((next & 1) && !(this.buttons & 1)) this.pulse |= 1;
    if ((next & 2) && !(this.buttons & 2)) this.pulse |= 2;
    this.x = Math.max(0, Math.min(319, x | 0));
    this.y = Math.max(0, Math.min(199, y | 0));
    this.buttons = next;
    if (wheel) this.wheel = (this.wheel + (wheel | 0)) | 0;
    this.irq.raise(IRQ.MOUSE, 'mouse');
    this.status = STATUS.ACTIVE;
  }

  read(addr) {
    const off = local(addr, MMIO.MOUSE);
    if (off === 0) return this.x >>> 0;
    if (off === 4) return this.y >>> 0;
    if (off === 8) {
      const value = (this.buttons | this.pulse) >>> 0;
      this.pulse = 0;
      return value;
    }
    if (off === 12) {
      const wheel = this.wheel | 0;
      this.wheel = 0;
      return wheel >>> 0;
    }
    return 0;
  }

  write() {}

  inspect() {
    return { ...super.inspect(), x: this.x, y: this.y, buttons: this.buttons, wheel: this.wheel, pulse: this.pulse };
  }
}

export class AudioDevice extends Component {
  constructor() {
    super({ id: 'audio', name: 'Audio controller', type: 'audio' });
    this.queue = [];
  }

  reset() {
    super.reset();
    this.queue = [];
  }

  beep({ frequency = 440, duration = 120, volume = 0.2, waveform = 'square' } = {}) {
    const tone = { frequency, duration, volume, waveform, cycle: Date.now() };
    this.queue.push(tone);
    if (this.queue.length > 32) this.queue.shift();
    this.status = STATUS.ACTIVE;
    return tone;
  }

  read(addr) {
    const off = local(addr, MMIO.AUDIO);
    if (off === 0) return this.queue.length;
    return 0;
  }

  write(addr, value) {
    const off = local(addr, MMIO.AUDIO);
    if (off === 4) this.beep({ frequency: value & 0xffff, duration: 80 });
  }

  inspect() {
    return { ...super.inspect(), last: this.queue[this.queue.length - 1] || null, queued: this.queue.length, capacity: 32 };
  }
}

export class NetworkAdapter extends Component {
  constructor() {
    super({ id: 'network', name: 'Network adapter', type: 'network' });
    this.mac = 0x42415401;
    this.tx = [];
    this.rx = [];
  }

  reset() {
    super.reset();
    this.tx = [];
    this.rx = [];
  }

  send(packet) {
    const frame = { ...packet, id: this.tx.length + 1, status: 'queued' };
    this.tx.push(frame);
    frame.status = 'delivered-internal';
    this.rx.push({ ...frame, status: 'received' });
    this.status = STATUS.ACTIVE;
    return frame;
  }

  read(addr) {
    const off = local(addr, MMIO.NETWORK);
    if (off === 0) return this.tx.length;
    if (off === 4) return this.rx.length;
    return 0;
  }

  write(addr, value) {
    const off = local(addr, MMIO.NETWORK);
    if (off === 8) this.send({ src: this.mac, dest: value >>> 0, payload: value >>> 0 });
  }

  inspect() {
    return { ...super.inspect(), mac: this.mac, tx: this.tx.length, rx: this.rx.length };
  }
}

export class PowerThermal extends Component {
  constructor() {
    super({ id: 'power', name: 'Power and cooling', type: 'power' });
    this.load = 0;
    this.gpuLoad = 0;
    this.cooler = 0.6;
    this.temperature = 32;
    this.throttled = false;
    this.threshold = 90;
  }

  reset() {
    super.reset();
    this.load = 0;
    this.gpuLoad = 0;
    this.temperature = 32;
    this.throttled = false;
  }

  tick() {
    const power = (this.load + this.gpuLoad) * 40;
    const target = 28 + power * (1.1 - this.cooler);
    this.temperature += (target - this.temperature) * 0.05;
    this.throttled = this.temperature >= this.threshold;
    this.status = this.throttled ? STATUS.WAITING : STATUS.ACTIVE;
  }

  read(addr) {
    const off = local(addr, MMIO.POWER);
    if (off === 0) return Math.round(this.temperature);
    if (off === 4) return this.throttled ? 1 : 0;
    if (off === 8) return Math.round((this.load + this.gpuLoad) * 40);
    return 0;
  }

  write(addr, value) {
    const off = local(addr, MMIO.POWER);
    if (off === 12) this.cooler = Math.max(0.1, Math.min(1, (value >>> 0) / 100));
  }

  inspect() {
    return {
      ...super.inspect(),
      simulated: true,
      temperature: Number(this.temperature.toFixed(1)),
      power: Number(((this.load + this.gpuLoad) * 40).toFixed(1)),
      throttled: this.throttled,
      cooler: this.cooler
    };
  }
}

export { SECTOR_SIZE };

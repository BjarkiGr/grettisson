import { STATUS, RAM_BASE, RAM_SIZE, ROM_BASE, ROM_SIZE, inRange } from './constants.js';
import { Component } from './component.js';

export class Memory extends Component {
  constructor({ id, name, type, base, size, writable }) {
    super({ id, name, type, config: { base, size, writable } });
    this.base = base;
    this.size = size;
    this.writable = writable;
    this.data = new Uint8Array(size);
    this.reads = 0;
    this.writes = 0;
    this.lastAddr = 0;
    this.protection = [];
  }

  reset() {
    super.reset();
    this.data.fill(0);
    this.reads = 0;
    this.writes = 0;
    this.lastAddr = 0;
  }

  load(bytes, offset = 0) {
    const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    this.data.set(src.subarray(0, this.size - offset), offset);
  }

  snapshot() {
    return this.data.slice();
  }

  restore(bytes) {
    this.data.set(bytes.subarray(0, this.size));
  }

  contains(addr) {
    return inRange(addr, this.base, this.size);
  }

  offset(addr) {
    const off = (addr >>> 0) - this.base;
    if (off < 0 || off >= this.size) throw new Error(`${this.name} out of bounds 0x${(addr >>> 0).toString(16)}`);
    return off;
  }

  read(addr, size = 4) {
    const off = this.offset(addr);
    this.reads += 1;
    this.lastAddr = addr >>> 0;
    this.status = STATUS.ACTIVE;
    if (size === 1) return this.data[off];
    if (off + 3 >= this.size) throw new Error(`${this.name} unaligned end`);
    return (this.data[off] | (this.data[off + 1] << 8) | (this.data[off + 2] << 16) | (this.data[off + 3] << 24)) >>> 0;
  }

  write(addr, value, size = 4) {
    if (!this.writable) throw new Error(`${this.name} is read-only`);
    const off = this.offset(addr);
    this.writes += 1;
    this.lastAddr = addr >>> 0;
    this.status = STATUS.ACTIVE;
    if (size === 1) {
      this.data[off] = value & 0xff;
      return;
    }
    if (off + 3 >= this.size) throw new Error(`${this.name} unaligned end`);
    const v = value >>> 0;
    this.data[off] = v & 0xff;
    this.data[off + 1] = (v >>> 8) & 0xff;
    this.data[off + 2] = (v >>> 16) & 0xff;
    this.data[off + 3] = (v >>> 24) & 0xff;
  }

  inspect() {
    return {
      ...super.inspect(),
      base: this.base,
      size: this.size,
      reads: this.reads,
      writes: this.writes,
      lastAddr: this.lastAddr,
      window: this.window(this.lastAddr || this.base, 32)
    };
  }

  window(addr, length = 32) {
    const start = Math.max(this.base, Math.min(addr >>> 0, this.base + this.size - length));
    const bytes = [];
    for (let i = 0; i < length; i += 1) bytes.push(this.data[start - this.base + i] || 0);
    return { addr: start, bytes };
  }
}

export class Ram extends Memory {
  constructor(size = RAM_SIZE) {
    super({ id: 'ram', name: 'RAM', type: 'memory', base: RAM_BASE, size, writable: true });
  }
}

export class Rom extends Memory {
  constructor(size = ROM_SIZE) {
    super({ id: 'rom', name: 'ROM', type: 'firmware', base: ROM_BASE, size, writable: false });
  }
}

export class MemoryController extends Component {
  constructor(bus, { latency = 2 } = {}) {
    super({ id: 'memory-controller', name: 'Memory controller', type: 'controller', config: { latency } });
    this.bus = bus;
    this.latency = latency;
    this.queue = [];
    this.completed = 0;
    this.errors = 0;
  }

  reset() {
    super.reset();
    this.queue = [];
    this.completed = 0;
    this.errors = 0;
  }

  request(op, addr, payload = 0, size = 4, source = 'cpu') {
    const item = { op, addr, payload, size, source, wait: this.latency };
    this.queue.push(item);
    this.status = STATUS.WAITING;
    return item;
  }

  tick() {
    if (!this.queue.length) {
      this.status = STATUS.IDLE;
      return null;
    }
    const head = this.queue[0];
    head.wait -= 1;
    if (head.wait > 0) return null;
    this.queue.shift();
    try {
      const txn = this.bus.transact({
        source: head.source,
        op: head.op,
        addr: head.addr,
        payload: head.payload,
        size: head.size
      });
      this.completed += 1;
      this.status = this.queue.length ? STATUS.WAITING : STATUS.IDLE;
      return txn;
    } catch (err) {
      this.errors += 1;
      this.fail(err.message);
      return null;
    }
  }

  inspect() {
    return {
      ...super.inspect(),
      latency: this.latency,
      queueDepth: this.queue.length,
      completed: this.completed,
      errors: this.errors
    };
  }
}

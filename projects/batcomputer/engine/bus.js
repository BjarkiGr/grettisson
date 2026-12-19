import { STATUS } from './constants.js';
import { Component } from './component.js';

export class Batboard extends Component {
  constructor() {
    super({ id: 'batboard', name: 'BATBOARD', type: 'motherboard' });
    this.devices = new Map();
    this.maxHistory = 4000;
    this.history = new Array(this.maxHistory);
    this.histCount = 0;
    this.histHead = 0;
    this.nextId = 1;
    this.cycle = 0;
    this.listeners = new Set();
    this.recordEnabled = true;
    this.transactions = 0;
    this.routes = [];
  }

  attach(device, decode) {
    this.devices.set(device.id, { device, decode });
    this.routes.push({ device, decode });
  }

  reset() {
    super.reset();
    this.histCount = 0;
    this.histHead = 0;
    this.nextId = 1;
    this.cycle = 0;
    this.transactions = 0;
    for (const { device } of this.devices.values()) device.reset();
  }

  onTransaction(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  find(addr) {
    for (let i = 0; i < this.routes.length; i += 1) {
      if (this.routes[i].decode(addr)) return this.routes[i].device;
    }
    return null;
  }

  recent(limit = 24) {
    const out = [];
    const count = Math.min(limit, this.histCount);
    for (let i = count; i > 0; i -= 1) {
      const idx = (this.histHead - i + this.maxHistory) % this.maxHistory;
      if (this.history[idx]) out.push(this.history[idx]);
    }
    return out;
  }

  exportHistory() {
    return this.recent(this.histCount);
  }

  transact({ source, dest, op, addr, payload = 0, size = 4 }) {
    const device = dest ? this.devices.get(dest)?.device : this.find(addr);
    this.transactions += 1;
    if (!device) {
      const miss = this.makeTxn(source, 'batboard', op, addr, payload, size, 'error', 'no device');
      this.record(miss);
      throw new Error(`BATBOARD: no device for address 0x${(addr >>> 0).toString(16)}`);
    }
    device.status = STATUS.ACTIVE;
    try {
      let result = payload >>> 0;
      if (op === 'read') result = device.read(addr, size) >>> 0;
      else if (op === 'write') device.write(addr, payload, size);
      device.status = STATUS.IDLE;
      if (this.recordEnabled || this.listeners.size) {
        const txn = this.makeTxn(source, device.id, op, addr, payload, size, 'complete', result);
        this.record(txn);
        return txn;
      }
      return { result, status: 'complete', dest: device.id };
    } catch (err) {
      const txn = this.makeTxn(source, device.id, op, addr, payload, size, 'error', String(err.message || err));
      device.fail(txn.result);
      this.record(txn);
      throw err;
    }
  }

  makeTxn(source, dest, op, addr, payload, size, status, result) {
    return {
      id: this.nextId++,
      source,
      dest,
      op,
      addr: addr >>> 0,
      payload: payload >>> 0,
      size,
      cycle: this.cycle,
      status,
      result
    };
  }

  record(txn) {
    if (this.recordEnabled) {
      this.history[this.histHead] = txn;
      this.histHead = (this.histHead + 1) % this.maxHistory;
      if (this.histCount < this.maxHistory) this.histCount += 1;
    }
    for (const fn of this.listeners) fn(txn);
  }

  inspect() {
    return {
      ...super.inspect(),
      cycle: this.cycle,
      devices: [...this.devices.keys()],
      transactions: this.transactions,
      history: this.histCount,
      last: this.recent(1)[0] || null
    };
  }
}

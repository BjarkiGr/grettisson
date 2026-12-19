import { STATUS } from './constants.js';
import { Component } from './component.js';

export class Batboard extends Component {
  constructor() {
    super({ id: 'batboard', name: 'BATBOARD', type: 'motherboard' });
    this.devices = new Map();
    this.history = [];
    this.nextId = 1;
    this.maxHistory = 4000;
    this.cycle = 0;
    this.listeners = new Set();
  }

  attach(device, decode) {
    this.devices.set(device.id, { device, decode });
  }

  reset() {
    super.reset();
    this.history = [];
    this.nextId = 1;
    this.cycle = 0;
    for (const { device } of this.devices.values()) device.reset();
  }

  onTransaction(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  find(addr) {
    for (const entry of this.devices.values()) {
      if (entry.decode(addr)) return entry.device;
    }
    return null;
  }

  transact({ source, dest, op, addr, payload = 0, size = 4 }) {
    const txn = {
      id: this.nextId++,
      source,
      dest: dest || 'batboard',
      op,
      addr: addr >>> 0,
      payload: payload >>> 0,
      size,
      cycle: this.cycle,
      status: 'issued',
      result: null
    };
    const device = dest ? this.devices.get(dest)?.device : this.find(addr);
    if (!device) {
      txn.status = 'error';
      txn.result = 'no device';
      this.record(txn);
      throw new Error(`BATBOARD: no device for address 0x${(addr >>> 0).toString(16)}`);
    }
    txn.dest = device.id;
    device.status = STATUS.ACTIVE;
    try {
      if (op === 'read') txn.result = device.read(addr, size) >>> 0;
      else if (op === 'write') {
        device.write(addr, payload, size);
        txn.result = payload >>> 0;
      } else {
        txn.result = null;
      }
      txn.status = 'complete';
      device.status = STATUS.IDLE;
    } catch (err) {
      txn.status = 'error';
      txn.result = String(err.message || err);
      device.fail(txn.result);
      this.record(txn);
      throw err;
    }
    this.record(txn);
    return txn;
  }

  record(txn) {
    this.history.push(txn);
    if (this.history.length > this.maxHistory) this.history.shift();
    for (const fn of this.listeners) fn(txn);
  }

  inspect() {
    return {
      ...super.inspect(),
      cycle: this.cycle,
      devices: [...this.devices.keys()],
      transactions: this.history.length,
      last: this.history[this.history.length - 1] || null
    };
  }
}

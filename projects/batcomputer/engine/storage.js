import { STATUS, MMIO, DISK_SIZE, SECTOR_SIZE, IRQ } from './constants.js';
import { Component } from './component.js';

const DIR_START = 64;
const DATA_START = 128;

export class Filesystem {
  constructor(disk) {
    this.disk = disk;
  }

  format() {
    this.disk.fill(0);
    this.writeMeta();
  }

  writeMeta() {
    const view = new DataView(this.disk.buffer);
    view.setUint32(0, 0x42565431, true);
    view.setUint32(4, DISK_SIZE, true);
    view.setUint32(8, SECTOR_SIZE, true);
  }

  entries() {
    const list = [];
    const view = new DataView(this.disk.buffer);
    for (let i = 0; i < 96; i += 1) {
      const at = DIR_START * SECTOR_SIZE + i * 64;
      if (this.disk[at] === 0) continue;
      const name = String.fromCharCode(...this.disk.subarray(at, at + 32)).replace(/\0+$/, '');
      list.push({
        index: i,
        name,
        type: this.disk[at + 32],
        size: view.getUint32(at + 36, true),
        sector: view.getUint32(at + 40, true),
        parent: view.getUint32(at + 44, true)
      });
    }
    return list;
  }

  find(path) {
    const parts = path.split('/').filter(Boolean);
    let parent = 0;
    let current = null;
    for (const part of parts) {
      current = this.entries().find((item) => item.parent === parent && item.name === part);
      if (!current) return null;
      parent = current.index + 1;
    }
    return current;
  }

  create(path, type = 1, data = new Uint8Array()) {
    const parts = path.split('/').filter(Boolean);
    const name = parts.pop();
    let parent = 0;
    if (parts.length) {
      const dir = this.find(parts.join('/'));
      if (!dir) throw new Error(`missing directory ${parts.join('/')}`);
      parent = dir.index + 1;
    }
    const existing = this.entries().find((item) => item.parent === parent && item.name === name);
    if (existing && type === 1) return this.writeEntry(existing, data);
    const free = this.freeEntry();
    const sector = this.alloc(data.length);
    this.store(free, { name, type, size: data.length, sector, parent });
    if (type === 1) this.writeSectors(sector, data);
    return this.entries().find((item) => item.index === free);
  }

  writeEntry(entry, data) {
    const need = Math.max(1, Math.ceil(data.length / SECTOR_SIZE));
    const sector = entry.sector && this.span(entry) >= need ? entry.sector : this.alloc(data.length, entry.index);
    this.writeSectors(sector, data);
    this.store(entry.index, { ...entry, type: 1, size: data.length, sector });
    return this.entries().find((item) => item.index === entry.index);
  }

  readFile(path) {
    const entry = this.find(path);
    if (!entry || entry.type !== 1) throw new Error(`file not found: ${path}`);
    return this.disk.slice(entry.sector * SECTOR_SIZE, entry.sector * SECTOR_SIZE + entry.size);
  }

  delete(path) {
    const entry = this.find(path);
    if (!entry) return false;
    this.disk.fill(0, DIR_START * SECTOR_SIZE + entry.index * 64, DIR_START * SECTOR_SIZE + entry.index * 64 + 64);
    return true;
  }

  rename(path, next) {
    const entry = this.find(path);
    if (!entry) throw new Error('missing file');
    const name = next.split('/').filter(Boolean).pop();
    this.store(entry.index, { ...entry, name });
  }

  copy(path, dest) {
    const entry = this.find(path);
    if (!entry) throw new Error(`missing ${path}`);
    if (entry.type === 2) {
      this.create(dest, 2, new Uint8Array());
      return this.find(dest);
    }
    return this.create(dest, 1, this.readFile(path));
  }

  move(path, dest) {
    this.copy(path, dest);
    this.delete(path);
  }

  usedBytes() {
    return this.entries().reduce((sum, item) => sum + (item.size || 0) + 64, 64 * SECTOR_SIZE);
  }

  children(parentPath = '') {
    const parent = parentPath ? ((this.find(parentPath)?.index ?? -1) + 1) : 0;
    return this.entries().filter((item) => item.parent === parent);
  }

  freeEntry() {
    for (let i = 0; i < 96; i += 1) {
      if (this.disk[DIR_START * SECTOR_SIZE + i * 64] === 0) return i;
    }
    throw new Error('directory full');
  }

  span(entry) {
    return Math.max(1, Math.ceil((entry.size || 0) / SECTOR_SIZE));
  }

  usedSectors(exceptIndex = -1) {
    const used = new Set();
    for (const item of this.entries()) {
      if (item.index === exceptIndex) continue;
      const count = this.span(item);
      for (let i = 0; i < count; i += 1) used.add(item.sector + i);
    }
    return used;
  }

  alloc(size, exceptIndex = -1) {
    const need = Math.max(1, Math.ceil(size / SECTOR_SIZE));
    const used = this.usedSectors(exceptIndex);
    const last = Math.floor(this.disk.length / SECTOR_SIZE) - need;
    for (let sector = DATA_START; sector <= last; sector += 1) {
      let free = true;
      for (let i = 0; i < need; i += 1) {
        if (used.has(sector + i)) {
          free = false;
          break;
        }
      }
      if (free) return sector;
    }
    throw new Error('disk full');
  }

  relocateOverlaps(start, count) {
    const end = start + count;
    for (const item of this.entries()) {
      if (item.sector >= end || item.sector + this.span(item) <= start) continue;
      if (item.sector === start && item.name === 'KERNEL' && item.parent === 0) continue;
      const bytes = item.type === 1
        ? this.disk.slice(item.sector * SECTOR_SIZE, item.sector * SECTOR_SIZE + item.size)
        : new Uint8Array();
      const sector = this.alloc(item.type === 1 ? item.size : 0);
      if (item.type === 1 && bytes.length) this.writeSectors(sector, bytes);
      this.store(item.index, { ...item, sector });
    }
  }

  store(index, entry) {
    const at = DIR_START * SECTOR_SIZE + index * 64;
    this.disk.fill(0, at, at + 64);
    const name = entry.name.slice(0, 31);
    for (let i = 0; i < name.length; i += 1) this.disk[at + i] = name.charCodeAt(i);
    this.disk[at + 32] = entry.type;
    const view = new DataView(this.disk.buffer);
    view.setUint32(at + 36, entry.size >>> 0, true);
    view.setUint32(at + 40, entry.sector >>> 0, true);
    view.setUint32(at + 44, entry.parent >>> 0, true);
  }

  writeSectors(sector, data) {
    this.disk.set(data, sector * SECTOR_SIZE);
  }
}

export class Batvault extends Component {
  constructor(irq) {
    super({ id: 'batvault', name: 'BATVAULT', type: 'storage', config: { capacity: DISK_SIZE } });
    this.irq = irq;
    this.disk = new Uint8Array(DISK_SIZE);
    this.fs = new Filesystem(this.disk);
    this.activity = [];
    this.lba = 0;
    this.count = 1;
    this.buffer = 0;
    this.busy = false;
  }

  reset() {
    super.reset();
    this.activity = [];
    this.busy = false;
  }

  note(op, detail) {
    this.activity.push({ op, detail, at: this.activity.length });
    if (this.activity.length > 200) this.activity.shift();
    this.status = STATUS.ACTIVE;
  }

  readSector(lba) {
    const start = lba * SECTOR_SIZE;
    this.note('read', `sector ${lba}`);
    return this.disk.slice(start, start + SECTOR_SIZE);
  }

  writeSector(lba, bytes) {
    const start = lba * SECTOR_SIZE;
    this.disk.set(bytes.subarray(0, SECTOR_SIZE), start);
    this.note('write', `sector ${lba}`);
  }

  read(addr) {
    const off = (addr >>> 0) - MMIO.STORAGE;
    if (off === 0) return this.busy ? 1 : 0;
    if (off === 4) return DISK_SIZE;
    if (off === 8) return this.lba;
    return 0;
  }

  write(addr, value) {
    const off = (addr >>> 0) - MMIO.STORAGE;
    if (off === 8) this.lba = value >>> 0;
    if (off === 12) this.count = value >>> 0;
    if (off === 16) this.buffer = value >>> 0;
    if (off === 20) this.transfer(value >>> 0);
  }

  transfer(cmd) {
    this.busy = true;
    const mem = this.machine?.ram;
    for (let i = 0; i < this.count; i += 1) {
      const sector = this.readSector(this.lba + i);
      const bus = this.machine?.bus;
      if (cmd === 1 && bus) {
        for (let b = 0; b < SECTOR_SIZE; b += 1) {
          bus.transact({ source: 'batvault', op: 'write', addr: this.buffer + i * SECTOR_SIZE + b, payload: sector[b], size: 1 });
        }
      }
      if (cmd === 2 && bus) {
        const bytes = new Uint8Array(SECTOR_SIZE);
        for (let b = 0; b < SECTOR_SIZE; b += 1) {
          bytes[b] = bus.transact({ source: 'batvault', op: 'read', addr: this.buffer + i * SECTOR_SIZE + b, size: 1 }).result & 0xff;
        }
        this.writeSector(this.lba + i, bytes);
      }
    }
    this.busy = false;
    this.irq?.raise(IRQ.STORAGE, 'storage');
  }

  inspect() {
    return {
      ...super.inspect(),
      files: this.fs.entries().length,
      activity: this.activity.slice(-8),
      lba: this.lba,
      count: this.count,
      busy: this.busy,
      capacity: this.disk.length,
      sectors: this.disk.length / SECTOR_SIZE
    };
  }
}

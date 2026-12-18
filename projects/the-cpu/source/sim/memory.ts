/** Hierarchical memory: DRAM + shared L3 + private L1I/L1D. */

export interface CacheStats {
  hits: number;
  misses: number;
}

export interface CacheLine {
  tag: number;
  valid: boolean;
  dirty: boolean;
  data: Uint32Array;
}

export class Cache {
  readonly lines: CacheLine[];
  readonly stats: CacheStats = { hits: 0, misses: 0 };
  readonly lineBytes: number;
  readonly sets: number;

  constructor(
    readonly name: string,
    lineCount: number,
    lineBytes = 64
  ) {
    this.lineBytes = lineBytes;
    this.sets = lineCount;
    const words = lineBytes / 4;
    this.lines = Array.from({ length: lineCount }, () => ({
      tag: 0,
      valid: false,
      dirty: false,
      data: new Uint32Array(words)
    }));
  }

  private index(addr: number): number {
    const lineAddr = Math.floor(addr / this.lineBytes);
    return lineAddr % this.sets;
  }

  private tag(addr: number): number {
    return Math.floor(addr / this.lineBytes);
  }

  lookup(addr: number): { hit: boolean; line: CacheLine; index: number } {
    const index = this.index(addr);
    const line = this.lines[index];
    const hit = line.valid && line.tag === this.tag(addr);
    if (hit) this.stats.hits += 1;
    else this.stats.misses += 1;
    return { hit, line, index };
  }

  fill(addr: number, words: Uint32Array): CacheLine {
    const index = this.index(addr);
    const line = this.lines[index];
    line.valid = true;
    line.dirty = false;
    line.tag = this.tag(addr);
    line.data.set(words.subarray(0, line.data.length));
    return line;
  }
}

export interface MemAccess {
  core: number;
  addr: number;
  value: number;
  instruction: boolean;
  write: boolean;
  hitL1: boolean;
  hitL3: boolean;
}

export class MemorySystem {
  readonly dram: Uint32Array;
  readonly l3: Cache;
  readonly l1i: Cache[];
  readonly l1d: Cache[];
  lastAccess: MemAccess | null = null;
  lastByCore: Array<MemAccess | null>;
  lastDataByCore: Array<MemAccess | null>;
  /** Cores that completed a data access since the last consumeFreshData(). */
  private freshData = new Set<number>();

  constructor(coreCount: number, dramWords = 65536) {
    this.dram = new Uint32Array(dramWords);
    this.l3 = new Cache('L3', 256, 64);
    this.l1i = Array.from({ length: coreCount }, (_, i) => new Cache(`L1I-${i}`, 64, 64));
    this.l1d = Array.from({ length: coreCount }, (_, i) => new Cache(`L1D-${i}`, 64, 64));
    this.lastByCore = Array.from({ length: coreCount }, () => null);
    this.lastDataByCore = Array.from({ length: coreCount }, () => null);
  }

  private record(access: MemAccess): void {
    this.lastAccess = access;
    this.lastByCore[access.core] = access;
    if (!access.instruction) {
      this.lastDataByCore[access.core] = access;
      this.freshData.add(access.core);
    }
  }

  consumeFreshData(core: number): MemAccess | null {
    if (!this.freshData.has(core)) return null;
    this.freshData.delete(core);
    return this.lastDataByCore[core];
  }

  clearAccessLog(): void {
    this.lastAccess = null;
    this.lastByCore.fill(null);
    this.lastDataByCore.fill(null);
    this.freshData.clear();
  }

  private lineWords(addr: number): Uint32Array {
    const base = Math.floor(addr / 64) * 16; // 64B / 4
    return this.dram.subarray(base, base + 16);
  }

  readWord(core: number, addr: number, instruction = false): { value: number; hitL1: boolean; hitL3: boolean } {
    const l1 = instruction ? this.l1i[core] : this.l1d[core];
    const l1Lookup = l1.lookup(addr);
    if (l1Lookup.hit) {
      const off = Math.floor((addr % 64) / 4);
      const value = l1Lookup.line.data[off];
      this.record({ core, addr, value, instruction, write: false, hitL1: true, hitL3: true });
      return { value, hitL1: true, hitL3: true };
    }

    const l3Lookup = this.l3.lookup(addr);
    let hitL3 = l3Lookup.hit;
    if (!hitL3) {
      this.l3.fill(addr, this.lineWords(addr));
    }
    const words = this.l3.lookup(addr).line.data;
    l1.fill(addr, words);
    const off = Math.floor((addr % 64) / 4);
    const value = words[off] ?? 0;
    this.record({ core, addr, value, instruction, write: false, hitL1: false, hitL3 });
    return { value, hitL1: false, hitL3 };
  }

  writeWord(core: number, addr: number, value: number): { hitL1: boolean; hitL3: boolean } {
    const wordIndex = Math.floor(addr / 4) % this.dram.length;
    this.dram[wordIndex] = value >>> 0;

    const l1 = this.l1d[core];
    const l1Lookup = l1.lookup(addr);
    let hitL1 = l1Lookup.hit;
    if (!hitL1) {
      l1.fill(addr, this.lineWords(addr));
    }
    const line = l1.lookup(addr).line;
    line.data[Math.floor((addr % 64) / 4)] = value >>> 0;
    line.dirty = true;

    const l3Lookup = this.l3.lookup(addr);
    let hitL3 = l3Lookup.hit;
    if (!hitL3) this.l3.fill(addr, this.lineWords(addr));
    const l3line = this.l3.lookup(addr).line;
    l3line.data[Math.floor((addr % 64) / 4)] = value >>> 0;
    l3line.dirty = true;

    this.record({
      core,
      addr,
      value: value >>> 0,
      instruction: false,
      write: true,
      hitL1,
      hitL3
    });
    return { hitL1, hitL3 };
  }
}

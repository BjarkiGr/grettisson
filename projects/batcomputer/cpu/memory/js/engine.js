/** Configurable educational cache and memory hierarchy. */

export const LEVELS = [
  { id: 'reg', name: 'CPU registers', latency: 1, size: 'bytes', note: 'The values an instruction is using right now.' },
  { id: 'l1', name: 'L1 cache', latency: 4, size: 'tens of KB', note: 'Private, tiny, and very close to a core.' },
  { id: 'l2', name: 'L2 cache', latency: 12, size: 'hundreds of KB', note: 'Larger and a little slower than L1.' },
  { id: 'l3', name: 'L3 cache', latency: 40, size: 'several MB', note: 'Often shared by the cores on a chip.' },
  { id: 'ram', name: 'RAM', latency: 200, size: 'GB', note: 'Working memory for running programs. Volatile.' },
  { id: 'ssd', name: 'SSD storage', latency: 20000, size: 'TB', note: 'Persistent storage. Much slower than RAM.' }
];

export class Cache {
  constructor({ sets = 4, ways = 1, lineSize = 16, policy = 'LRU' } = {}) {
    this.sets = sets;
    this.ways = ways;
    this.lineSize = lineSize;
    this.policy = policy;
    this.clock = 0;
    this.hits = 0;
    this.misses = 0;
    this.lines = Array.from({ length: sets }, () => []);
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
  }

  locate(addr) {
    const lineAddr = Math.floor(addr / this.lineSize);
    const set = lineAddr % this.sets;
    const tag = Math.floor(lineAddr / this.sets);
    return { set, tag, lineAddr };
  }

  access(addr) {
    this.clock += 1;
    const { set, tag } = this.locate(addr);
    const bucket = this.lines[set];
    const found = bucket.find((line) => line.tag === tag);
    if (found) {
      this.hits += 1;
      found.used = this.clock;
      return { hit: true, set, tag, evicted: null };
    }
    this.misses += 1;
    let evicted = null;
    if (bucket.length >= this.ways) {
      const index = this.policy === 'FIFO'
        ? bucket.reduce((best, line, i) => (line.born < bucket[best].born ? i : best), 0)
        : bucket.reduce((best, line, i) => (line.used < bucket[best].used ? i : best), 0);
      evicted = bucket[index];
      bucket.splice(index, 1);
    }
    bucket.push({ tag, born: this.clock, used: this.clock });
    return { hit: false, set, tag, evicted };
  }

  snapshot() {
    return {
      hits: this.hits,
      misses: this.misses,
      hitRate: this.hits + this.misses ? this.hits / (this.hits + this.misses) : 0,
      lines: this.lines.map((bucket) => bucket.map((line) => ({ ...line })))
    };
  }
}

export function runPattern(cache, addresses) {
  cache.resetStats();
  return addresses.map((addr) => ({ addr, ...cache.access(addr) }));
}

export function sequential(count, stride = 4, start = 0) {
  return Array.from({ length: count }, (_, i) => start + i * stride);
}

export function scattered(count, span = 4096, seed = 7) {
  let x = seed;
  return Array.from({ length: count }, () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x % span;
  });
}

export function repeated(addresses, times) {
  const out = [];
  for (let i = 0; i < times; i++) out.push(...addresses);
  return out;
}

export function followData(addr, present) {
  const path = [];
  for (const level of LEVELS) {
    path.push({ ...level, hit: Boolean(present[level.id]) });
    if (present[level.id]) break;
  }
  const latency = path.reduce((sum, step) => sum + step.latency, 0);
  return { path, latency, foundAt: path[path.length - 1].id };
}

export function createRam(size = 256) {
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i++) data[i] = (i * 13 + 7) & 0xff;
  return data;
}

export const STORAGE_COMPARE = [
  { name: 'RAM', purpose: 'Hold running programs and working data', persistent: 'No — contents vanish without power', latency: 'Educational model: ~100 ns class', capacity: 'Typically gigabytes', access: 'Byte-addressable, random access' },
  { name: 'SSD', purpose: 'Keep files and the operating system', persistent: 'Yes', latency: 'Educational model: tens to hundreds of µs', capacity: 'Typically hundreds of GB to TB', access: 'Block/page oriented' }
];

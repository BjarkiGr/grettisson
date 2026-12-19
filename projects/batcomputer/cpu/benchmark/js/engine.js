/** Deterministic hypothetical-processor model. Not a commercial benchmark. */

export function createProcessor(spec = {}) {
  return {
    name: spec.name || 'Hypothesis',
    cores: spec.cores ?? 4,
    ghz: spec.ghz ?? 3.2,
    cacheKB: spec.cacheKB ?? 512,
    memLatency: spec.memLatency ?? 80,
    bandwidth: spec.bandwidth ?? 40,
    parallel: spec.parallel ?? spec.cores ?? 4,
    powerW: spec.powerW ?? 45
  };
}

export function runWorkload(proc, workload) {
  const cores = Math.max(1, proc.cores);
  const parallel = Math.max(1, Math.min(proc.parallel, cores * 4));
  let instructions = 0;
  let mem = 0;
  let hits = 0;
  let misses = 0;
  let cycles = 0;

  if (workload === 'serial') {
    instructions = 4000;
    mem = 800;
    misses = Math.round(mem * cacheMissRate(proc, 0.08));
    hits = mem - misses;
    cycles = instructions + misses * proc.memLatency;
  } else if (workload === 'parallel') {
    instructions = 16000;
    mem = 2000;
    misses = Math.round(mem * cacheMissRate(proc, 0.1));
    hits = mem - misses;
    cycles = Math.ceil(instructions / parallel) + misses * Math.ceil(proc.memLatency / 4);
  } else if (workload === 'matrix') {
    instructions = 64 * 64 * 64 * 2;
    mem = 64 * 64 * 3;
    misses = Math.round(mem * cacheMissRate(proc, 0.12));
    hits = mem - misses;
    cycles = Math.ceil(instructions / parallel) + misses * 12;
  } else if (workload === 'memory') {
    instructions = 3000;
    mem = 6000;
    misses = Math.round(mem * cacheMissRate(proc, 0.35));
    hits = mem - misses;
    const transfer = Math.ceil((mem * 64) / Math.max(1, proc.bandwidth));
    cycles = instructions + misses * proc.memLatency + transfer;
  } else if (workload === 'primes') {
    instructions = 12000;
    mem = 400;
    misses = Math.round(mem * cacheMissRate(proc, 0.05));
    hits = mem - misses;
    cycles = Math.ceil(instructions / Math.max(1, cores)) + misses * 8;
  } else if (workload === 'graphics') {
    instructions = 24000;
    mem = 5000;
    misses = Math.round(mem * cacheMissRate(proc, 0.18));
    hits = mem - misses;
    cycles = Math.ceil(instructions / parallel) + Math.ceil(mem / Math.max(1, proc.bandwidth / 8));
  } else {
    throw new Error(`Unknown workload ${workload}`);
  }

  const seconds = cycles / (proc.ghz * 1e9);
  const utilisation = Math.min(1, instructions / Math.max(1, cycles * cores));
  const energy = proc.powerW * seconds * (0.45 + 0.55 * utilisation);
  return {
    workload,
    instructions,
    cycles,
    seconds,
    hits,
    misses,
    mem,
    utilisation,
    powerW: proc.powerW,
    energyJ: energy,
    note: 'Educational model only. Real processors depend on ISA, compilers, caches, and many other factors.'
  };
}

function cacheMissRate(proc, base) {
  const factor = Math.max(0.25, 512 / Math.max(32, proc.cacheKB));
  return Math.min(0.95, base * factor);
}

export function compare(processors, workload) {
  return processors.map((proc) => ({ proc, result: runWorkload(proc, workload) }));
}

export const WORKLOADS = [
  { id: 'serial', name: 'Single-threaded arithmetic' },
  { id: 'parallel', name: 'Parallel calculations' },
  { id: 'matrix', name: 'Matrix multiplication' },
  { id: 'memory', name: 'Memory-intensive operations' },
  { id: 'primes', name: 'Prime number search' },
  { id: 'graphics', name: 'Graphics-oriented workload' }
];

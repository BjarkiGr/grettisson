// Repeatable BATCOMPUTER performance workloads.
// Usage: node test/batcomputer-perf.mjs [--label baseline]
import { performance } from 'node:perf_hooks';
import { assemble } from '../projects/batcomputer/engine/assembler.js';
import { Batboard } from '../projects/batcomputer/engine/bus.js';
import { Ram } from '../projects/batcomputer/engine/memory.js';
import { Wayne32 } from '../projects/batcomputer/engine/cpu.js';
import { createMachine } from '../projects/batcomputer/engine/machine.js';
import { BatVision } from '../projects/batcomputer/engine/gpu.js';
import { compile } from '../projects/batcomputer/engine/batscript.js';

const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'run';

function now() {
  return performance.now();
}

function rate(count, ms) {
  return ms <= 0 ? 0 : Math.round((count / ms) * 1000);
}

function makeCpu() {
  const bus = new Batboard();
  const ram = new Ram();
  bus.attach(ram, (addr) => addr >= 0x10000 && addr < 0x110000);
  const cpu = new Wayne32(bus);
  return { bus, ram, cpu };
}

function load(cpu, ram, source, origin = 0x10000) {
  const program = assemble(source, origin);
  ram.load(program.bytes, origin - 0x10000);
  cpu.boot(origin, 0x10f000);
  return program;
}

function bench(name, fn) {
  const start = now();
  const extra = fn() || {};
  const ms = now() - start;
  return { name, ms: Number(ms.toFixed(2)), ...extra };
}

const results = [];

results.push(bench('arithmetic-1e6', () => {
  const { cpu, ram, bus } = makeCpu();
  load(cpu, ram, `
    MOVI r1, 1
    MOVI r2, 0
    MOVI r3, 250000
  loop:
    ADD r2, r2, r1
    ADD r2, r2, r1
    ADD r2, r2, r1
    ADD r2, r2, r1
    SUB r3, r3, r1
    JNZ loop
    HALT
  `);
  const before = cpu.retired;
  cpu.instructionLimit = 2_000_000;
  cpu.run(2_000_000);
  const executed = cpu.retired - before;
  return {
    instructions: executed,
    ips: rate(executed, now() && 0) ,
    ramReads: ram.reads,
    ramWrites: ram.writes,
    transactions: bus.nextId - 1,
    halted: cpu.halted,
    r2: cpu.gpr[2]
  };
}));

// Fix ips after timing: recompute below.

results.push(bench('memory-rw', () => {
  const { cpu, ram, bus } = makeCpu();
  load(cpu, ram, `
    LI r4, 0x00012000
    MOVI r1, 1
    MOVI r2, 0
    MOVI r3, 50000
  loop:
    STORE r2, r4, 0
    LOAD r5, r4, 0
    ADD r2, r2, r1
    ADDI r4, r4, 4
    SUB r3, r3, r1
    JNZ loop
    HALT
  `);
  cpu.instructionLimit = 2_000_000;
  cpu.run(2_000_000);
  return {
    instructions: cpu.retired,
    ramReads: ram.reads,
    ramWrites: ram.writes,
    transactions: bus.nextId - 1,
    sample: ram.read(0x12000)
  };
}));

results.push(bench('bus-transactions', () => {
  const bus = new Batboard();
  const ram = new Ram();
  bus.attach(ram, (addr) => addr >= 0x10000 && addr < 0x110000);
  const n = 200000;
  for (let i = 0; i < n; i += 1) {
    bus.transact({ source: 'bench', op: 'write', addr: 0x12000 + ((i & 255) * 4), payload: i, size: 4 });
    bus.transact({ source: 'bench', op: 'read', addr: 0x12000 + ((i & 255) * 4), size: 4 });
  }
  return { transactions: n * 2, history: bus.histCount };
}));

results.push(bench('matrix-mul', () => {
  const { cpu, ram } = makeCpu();
  load(cpu, ram, `
    MOVI r1, 0
    MOVI r8, 8
    LI r10, 0x00013000
  row:
    MOVI r2, 0
  col:
    MOVI r3, 0
    MOVI r4, 0
  dot:
    MOV r5, r1
    MUL r5, r5, r8
    ADD r5, r5, r4
    SHL r5, r5, r1
    ADD r5, r5, r10
    LOAD r6, r5, 0
    MOV r7, r4
    MUL r7, r7, r8
    ADD r7, r7, r2
    SHL r7, r7, r1
    LI r9, 0x00013100
    ADD r7, r7, r9
    LOAD r9, r7, 0
    MUL r6, r6, r9
    ADD r3, r3, r6
    ADDI r4, r4, 1
    CMP r4, r8
    JNZ dot
    MOV r5, r1
    MUL r5, r5, r8
    ADD r5, r5, r2
    SHL r5, r5, r1
    LI r9, 0x00013200
    ADD r5, r5, r9
    STORE r3, r5, 0
    ADDI r2, r2, 1
    CMP r2, r8
    JNZ col
    ADDI r1, r1, 1
    CMP r1, r8
    JNZ row
    HALT
  `);
  for (let i = 0; i < 64; i += 1) {
    ram.write(0x13000 + i * 4, (i % 7) + 1);
    ram.write(0x13100 + i * 4, (i % 5) + 1);
  }
  cpu.instructionLimit = 2_000_000;
  cpu.run(2_000_000);
  return { instructions: cpu.retired, halted: cpu.halted, sample: ram.read(0x13200) };
}));

results.push(bench('framebuffer-draw', () => {
  const gpu = new BatVision(null, null);
  const startClear = now();
  gpu.clear(0x0016181c);
  const clearMs = now() - startClear;
  const startRects = now();
  for (let i = 0; i < 200; i += 1) gpu.rect(i % 200, i % 100, 40, 20, 0x00ffb020, true);
  const rectMs = now() - startRects;
  const startPresent = now();
  gpu.present();
  const presentMs = now() - startPresent;
  return {
    clearMs: Number(clearMs.toFixed(2)),
    rectMs: Number(rectMs.toFixed(2)),
    presentMs: Number(presentMs.toFixed(2)),
    pixelLog: gpu.pixelLog.size,
    frame: gpu.frame
  };
}));

results.push(bench('gotham-boot-and-run', () => {
  const machine = createMachine();
  const bootStart = now();
  machine.powerOn();
  const boot = machine.runUntilDesktop();
  const bootMs = now() - bootStart;
  const runStart = now();
  const before = machine.cpu.retired;
  machine.run(50000);
  const runMs = now() - runStart;
  const executed = machine.cpu.retired - before;
  return {
    bootMs: Number(bootMs.toFixed(2)),
    bootSteps: boot.steps,
    stage: boot.stage,
    runMs: Number(runMs.toFixed(2)),
    runInstructions: executed,
    runIps: rate(executed, runMs),
    frame: machine.gpu.frame,
    history: machine.bus.history.length,
    fault: machine.fault
  };
}));

results.push(bench('guest-process', () => {
  const machine = createMachine();
  machine.powerOn();
  machine.runUntilDesktop();
  const program = compile('let n = 0\nwhile n < 200\n  n = n + 1\nend\nprint n\n');
  machine.spawn(program.bytes);
  const before = machine.cpu.retired;
  machine.run(80000);
  return {
    instructions: machine.cpu.retired - before,
    console: machine.consoleText(),
    fault: machine.fault,
    mode: machine.cpu.mode
  };
}));

results.push(bench('save-load', () => {
  const machine = createMachine();
  machine.powerOn();
  machine.runUntilDesktop();
  const saveStart = now();
  const snap = machine.snapshot();
  const saveMs = now() - saveStart;
  const loadStart = now();
  machine.restore(snap);
  const loadMs = now() - loadStart;
  return {
    saveMs: Number(saveMs.toFixed(2)),
    loadMs: Number(loadMs.toFixed(2)),
    ramBytes: snap.ram.byteLength,
    diskBytes: snap.disk.byteLength
  };
}));

for (const row of results) {
  if (row.instructions && row.ms) row.ips = rate(row.instructions, row.ms);
  if (row.transactions && row.ms && !row.tps) row.tps = rate(row.transactions, row.ms);
}

const report = {
  label,
  at: new Date().toISOString(),
  host: 'node',
  results
};
console.log(JSON.stringify(report, null, 2));

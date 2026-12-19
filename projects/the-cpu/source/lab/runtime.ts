import type { Simulator } from '../sim/engine';
import type { Instruction } from '../sim/isa';
import { flatten, parseExpression } from './expr';
import { fibSequence, multiply, splitRange, sumRange } from './math';
import { arithProgram, dotProgram, fibProgram, primeProgram, sumProgram } from './programs';

export type CoreMood = 'Idle' | 'Fetching instruction' | 'Decoding instruction' | 'Executing' | 'Writing result' | 'Waiting for memory' | 'Completed';

export interface LabTask {
  id: number;
  title: string;
  program: Instruction[];
  resultReg: number;
  status: 'queued' | 'running' | 'done';
  core: number | null;
  result: number | null;
  detail: string;
  storeBase?: number;
}

export interface LabState {
  active: boolean;
  title: string;
  blurb: string;
  status: string;
  result: string;
  breakdown: string[];
  log: string[];
  learn: string;
  tasks: LabTask[];
  coresAllowed: number;
  completedTasks: number;
  activeTasks: number;
  singleCoreCycles: number | null;
  multiCoreCycles: number | null;
}

export class LabRuntime {
  state: LabState = emptyState();
  private assignCooldown = 0;
  private startedCycle = 0;

  constructor(private sim: Simulator) {}

  get active(): boolean {
    return this.state.active;
  }

  stop(): void {
    this.state = emptyState();
  }

  runArithmetic(op: string, left: number, right: number): void {
    const program = arithProgram(op, left, right);
    const symbol = op;
    this.begin(
      'Basic arithmetic',
      `Assign ${left} ${symbol} ${right} to one core and follow it through the ALU.`,
      [{ title: `${left} ${symbol} ${right}`, program, resultReg: 3, detail: 'One arithmetic task' }],
      1
    );
  }

  runSum(start: number, end: number, cores: number): void {
    const chunks = splitRange(start, end, cores);
    const tasks = chunks.map((c) => ({
      title: `Sum ${c.start}–${c.end}`,
      program: sumProgram(c.start, c.end),
      resultReg: 3,
      detail: `Adds ${c.end - c.start + 1} numbers`
    }));
    this.begin(
      'Large sum',
      `Split ${start} through ${end} into ${chunks.length} chunks. The scheduler gives each free core one chunk.`,
      tasks,
      cores
    );
    this.state.breakdown.push(`Expected total ${sumRange(start, end)}.`);
    this.state.singleCoreCycles = estimateCycles(tasks.map((t) => t.program), 1);
    this.state.multiCoreCycles = estimateCycles(tasks.map((t) => t.program), cores);
  }

  runPrimes(start: number, end: number, cores: number): void {
    const chunks = splitRange(start, end, cores);
    const tasks = chunks.map((c, i) => ({
      title: `Primes ${c.start}–${c.end}`,
      program: primeProgram(c.start, c.end, 0x400 + i * 0x80),
      resultReg: 3,
      detail: `Tests ${c.end - c.start + 1} candidates`,
      storeBase: 0x400 + i * 0x80
    }));
    this.begin(
      'Prime search',
      `Each core tests its own slice of ${start}–${end}. A number is prime only when no divisor up to its square root divides it.`,
      tasks,
      cores
    );
  }

  runFib(terms: number): void {
    this.begin(
      'Fibonacci',
      'Each term depends on the two before it, so one core walks the sequence. The other cores stay idle.',
      [{ title: `${terms} Fibonacci terms`, program: fibProgram(terms), resultReg: 3, detail: 'Sequential dependency' }],
      1
    );
    this.state.breakdown.push(`Sequence: ${fibSequence(terms).join(', ')}`);
  }

  runMatrix(rows = 2, inner = 3, cols = 2): void {
    const r = Math.max(1, Math.min(4, rows | 0));
    const kMax = Math.max(1, Math.min(4, inner | 0));
    const c = Math.max(1, Math.min(4, cols | 0));
    const a = Array.from({ length: r }, (_, i) => Array.from({ length: kMax }, (_, k) => ((i + 1) * (k + 2)) % 7 + 1));
    const b = Array.from({ length: kMax }, (_, k) => Array.from({ length: c }, (_, j) => ((k + 2) * (j + 1)) % 6 + 1));
    const product = multiply(a, b);
    const tasks = [];
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b[0].length; j++) {
        const pairs = a[i].map((v, k) => [v, b[k][j]] as [number, number]);
        tasks.push({
          title: `Cell ${i},${j}`,
          program: dotProgram(pairs),
          resultReg: 3,
          detail: pairs.map(([x, y]) => `${x}×${y}`).join(' + ')
        });
      }
    }
    this.begin(
      'Matrix multiply',
      'Each output cell is an independent dot product, so the scheduler can hand cells to different cores.',
      tasks,
      Math.min(this.sim.cores.length, tasks.length)
    );
    this.state.breakdown.push(`A = ${a.map((row) => `[${row.join(' ')}]`).join(' ')}`);
    this.state.breakdown.push(`B = ${b.map((row) => `[${row.join(' ')}]`).join(' ')}`);
    this.state.breakdown.push(`Expected matrix ${product.map((row) => row.join(' ')).join(' | ')}`);
  }

  runExpression(source: string): void {
    const tree = parseExpression(source);
    const flat = flatten(tree);
    if (!flat.ops.length) {
      this.begin('Expression', `The expression is the number ${flat.value}.`, [], 1);
      this.state.result = String(flat.value);
      this.state.status = 'Complete';
      return;
    }
    const tasks = flat.ops.map((op) => ({
      title: op.text,
      program: arithProgram(op.op, op.left, op.right),
      resultReg: 3,
      detail: op.text
    }));
    this.begin('Expression', `Parsed "${source}" into ${tasks.length} operation${tasks.length === 1 ? '' : 's'}. Dependent steps run one after another on the cores.`, tasks, 1);
    this.state.breakdown.push(`Expression result ${flat.value}.`);
    for (const op of flat.ops) this.state.log.push(op.text);
  }

  /** Call once per simulated cycle, after the cores have ticked. */
  afterCycle(): void {
    if (!this.state.active) return;
    this.collectFinished();
    if (this.assignCooldown > 0) this.assignCooldown--;
    else this.assignOne();
    if (this.state.tasks.every((t) => t.status === 'done')) this.finish();
    this.state.learn = this.describe();
  }

  coreMood(coreId: number): CoreMood {
    const core = this.sim.cores[coreId];
    const task = this.state.tasks.find((t) => t.core === coreId && t.status === 'running');
    if (!task) {
      if (this.state.active && core.halted) return this.state.tasks.some((t) => t.core === coreId) ? 'Completed' : 'Idle';
      return core.halted ? 'Idle' : 'Executing';
    }
    const stage = core.inFlight[0]?.stage;
    if (stage === 'fetch') return 'Fetching instruction';
    if (stage === 'decode') return 'Decoding instruction';
    if (stage === 'memory') return 'Waiting for memory';
    if (stage === 'writeback' || stage === 'retire') return 'Writing result';
    if (stage === 'execute') return 'Executing';
    return core.halted ? 'Completed' : 'Fetching instruction';
  }

  private begin(title: string, blurb: string, tasks: Array<Omit<LabTask, 'id' | 'status' | 'core' | 'result'>>, cores: number): void {
    this.sim.parkAll();
    this.sim.setPlaying(true);
    this.startedCycle = this.sim.cycle;
    this.assignCooldown = 0;
    this.state = {
      ...emptyState(),
      active: true,
      title,
      blurb,
      status: 'Distributing tasks',
      coresAllowed: Math.max(1, Math.min(cores, this.sim.cores.length)),
      tasks: tasks.map((t, i) => ({ ...t, id: i + 1, status: 'queued', core: null, result: null })),
      log: [`Loaded ${title}.`],
      learn: blurb
    };
  }

  private assignOne(): void {
    const running = this.state.tasks.filter((t) => t.status === 'running').length;
    if (running >= this.state.coresAllowed) return;
    const task = this.state.tasks.find((t) => t.status === 'queued');
    if (!task) return;
    const core = this.sim.cores.find((c) => !this.state.tasks.some((t) => t.core === c.id && t.status === 'running'));
    if (!core) return;
    this.sim.assignCore(core.id, task.program);
    task.status = 'running';
    task.core = core.id;
    this.state.activeTasks = this.state.tasks.filter((t) => t.status === 'running').length;
    this.state.status = `Core ${core.id} started ${task.title}`;
    this.state.log.push(`Scheduler assigned "${task.title}" to core ${core.id}.`);
    this.assignCooldown = 2;
  }

  private collectFinished(): void {
    for (const task of this.state.tasks) {
      if (task.status !== 'running' || task.core === null) continue;
      const core = this.sim.cores[task.core];
      if (!(core.halted && core.inFlight.length === 0)) continue;
      task.result = core.regs[task.resultReg] | 0;
      task.status = 'done';
      this.state.completedTasks++;
      this.state.log.push(`Core ${task.core} finished "${task.title}" with ${task.result}.`);
    }
    this.state.activeTasks = this.state.tasks.filter((t) => t.status === 'running').length;
  }

  private finish(): void {
    if (!this.state.active || this.state.status === 'Complete') return;
    const results = this.state.tasks.map((t) => t.result ?? 0);
    if (this.state.title === 'Large sum') {
      const total = results.reduce((a, b) => a + b, 0);
      this.state.result = String(total);
      this.state.breakdown.unshift(`Partial sums ${results.join(' + ')} = ${total}.`);
      if (this.state.singleCoreCycles && this.state.multiCoreCycles) {
        this.state.breakdown.push(
          `Educational timing model: about ${this.state.singleCoreCycles} cycles on 1 core, about ${this.state.multiCoreCycles} cycles on ${this.state.coresAllowed} cores. This is not a hardware benchmark.`
        );
      }
    } else if (this.state.title === 'Prime search') {
      const found: number[] = [];
      for (const task of this.state.tasks) {
        const count = task.result ?? 0;
        const base = task.storeBase ?? 0x400;
        for (let i = 1; i <= count; i++) {
          const word = this.sim.mem.readWord(task.core ?? 0, base + i * 4, false);
          found.push(word.value | 0);
        }
      }
      found.sort((a, b) => a - b);
      this.state.result = found.join(', ') || 'none';
      this.state.breakdown.unshift(`Each core stored the primes it found. Combined list: ${this.state.result}.`);
    } else if (this.state.title === 'Matrix multiply') {
      this.state.result = results.join(', ');
      this.state.breakdown.unshift(`Cell results in row order: ${results.join(', ')}.`);
    } else if (this.state.title === 'Fibonacci') {
      const terms = Number((this.state.tasks[0]?.title ?? '0').split(' ')[0]) || 1;
      const seq: number[] = [];
      const core = this.state.tasks[0]?.core ?? 0;
      for (let i = 0; i < terms; i++) {
        seq.push(this.sim.mem.readWord(core, 0x500 + i * 4, false).value | 0);
      }
      this.state.result = seq.join(', ');
      this.state.breakdown.unshift('Each term was written to memory by the core, then read back for this list.');
    } else {
      this.state.result = String(results[results.length - 1] ?? '');
      this.state.breakdown.unshift(`The core returned ${this.state.result} from its result register.`);
    }
    this.state.status = 'Complete';
    this.state.active = true;
    this.state.log.push(`Result: ${this.state.result}`);
    this.state.learn = `${this.state.title} is complete. Result: ${this.state.result}.`;
    void this.startedCycle;
  }

  private describe(): string {
    const running = this.state.tasks.find((t) => t.status === 'running' && t.core !== null);
    if (this.state.status === 'Complete') return this.state.learn;
    if (!running || running.core === null) return 'The scheduler is looking for a free core.';
    const mood = this.coreMood(running.core);
    const core = this.sim.cores[running.core];
    const insn = core.lastRetired ?? running.title;
    if (mood === 'Fetching instruction') return `Core ${running.core} is fetching the next instruction for ${running.title}.`;
    if (mood === 'Decoding instruction') return `Core ${running.core} has fetched an instruction. The control unit is decoding it.`;
    if (mood === 'Executing') return `Core ${running.core} is executing ${insn}. The ALU is doing the arithmetic.`;
    if (mood === 'Waiting for memory') return `Core ${running.core} is waiting on memory while working on ${running.title}.`;
    if (mood === 'Writing result') return `Core ${running.core} is writing a result into a register.`;
    return this.state.blurb;
  }
}

function emptyState(): LabState {
  return {
    active: false,
    title: '',
    blurb: '',
    status: 'Idle',
    result: '',
    breakdown: [],
    log: [],
    learn: 'Choose a workload and run it. The cores stay visible while the calculation moves through them.',
    tasks: [],
    coresAllowed: 1,
    completedTasks: 0,
    activeTasks: 0,
    singleCoreCycles: null,
    multiCoreCycles: null
  };
}

function estimateCycles(programs: Instruction[][], cores: number): number {
  // Educational model: cycles are proportional to instruction count, divided across the cores that can run at once.
  const lengths = programs.map((p) => p.length);
  const workers = Math.max(1, cores);
  let total = 0;
  const load = Array(workers).fill(0);
  for (const len of lengths) {
    let best = 0;
    for (let i = 1; i < workers; i++) if (load[i] < load[best]) best = i;
    load[best] += len * 6;
  }
  total = Math.max(...load);
  return total;
}

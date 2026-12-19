import type { Instruction } from '../sim/isa';

class Asm {
  readonly ins: Instruction[] = [];
  private labels = new Map<string, number>();
  private pending: { index: number; label: string }[] = [];

  label(name: string): void {
    this.labels.set(name, this.ins.length);
  }

  emit(insn: Instruction): void {
    this.ins.push(insn);
    // The pipeline writes a register back three stages after execute.
    // Three NOPs keep a later instruction from reading a stale register.
    if (insn.op !== 'HALT') {
      this.ins.push({ op: 'NOP', label: 'wait' }, { op: 'NOP', label: 'wait' }, { op: 'NOP', label: 'wait' });
    }
  }

  jump(op: 'JMP' | 'BEQ' | 'BNE', label: string, rs1?: number, rs2?: number): void {
    this.pending.push({ index: this.ins.length, label });
    this.emit({ op, rs1, rs2, imm: 0, label: `${op} ${label}` });
  }

  finish(): Instruction[] {
    for (const p of this.pending) {
      const target = this.labels.get(p.label);
      if (target === undefined) throw new Error(`Missing label ${p.label}`);
      this.ins[p.index].imm = target;
    }
    return this.ins;
  }
}

function load(a: Asm, rd: number, value: number, label: string): void {
  a.emit({ op: 'ADDI', rd, rs1: 0, imm: value | 0, label });
}

/** Sum integers from `start` through `end`, inclusive. Result in r3. */
export function sumProgram(start: number, end: number): Instruction[] {
  const a = new Asm();
  load(a, 1, start, `i = ${start}`);
  load(a, 2, end + 1, `stop = ${end + 1}`);
  load(a, 3, 0, 'sum = 0');
  a.label('loop');
  a.emit({ op: 'ADD', rd: 3, rs1: 3, rs2: 1, label: 'sum += i' });
  a.emit({ op: 'ADDI', rd: 1, rs1: 1, imm: 1, label: 'i++' });
  a.jump('BNE', 'loop', 1, 2);
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

export function addProgram(left: number, right: number): Instruction[] {
  const a = new Asm();
  load(a, 1, left, `r1 = ${left}`);
  load(a, 2, right, `r2 = ${right}`);
  a.emit({ op: 'ADD', rd: 3, rs1: 1, rs2: 2, label: 'r3 = r1 + r2' });
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

export function subProgram(left: number, right: number): Instruction[] {
  const a = new Asm();
  load(a, 1, left, `r1 = ${left}`);
  load(a, 2, right, `r2 = ${right}`);
  a.emit({ op: 'SUB', rd: 3, rs1: 1, rs2: 2, label: 'r3 = r1 - r2' });
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

/** Repeated addition. Result in r3. */
export function mulProgram(left: number, right: number): Instruction[] {
  const a = new Asm();
  const n = Math.abs(right | 0);
  const sign = right < 0 !== left < 0 ? -1 : 1;
  load(a, 1, Math.abs(left | 0), `addend = ${Math.abs(left | 0)}`);
  load(a, 2, n, `count = ${n}`);
  load(a, 3, 0, 'product = 0');
  a.label('loop');
  a.jump('BEQ', 'sign', 2, 0);
  a.emit({ op: 'ADD', rd: 3, rs1: 3, rs2: 1, label: 'product += addend' });
  a.emit({ op: 'ADDI', rd: 2, rs1: 2, imm: -1, label: 'count--' });
  a.jump('JMP', 'loop');
  a.label('sign');
  if (sign < 0) a.emit({ op: 'SUB', rd: 3, rs1: 0, rs2: 3, label: 'negate product' });
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

/** Integer division by repeated subtraction. Quotient in r3, remainder in r1. */
export function divProgram(left: number, right: number): Instruction[] {
  if ((right | 0) === 0) throw new Error('Division by zero');
  const dividend = Math.abs(left | 0);
  const divisor = Math.abs(right | 0);
  const negative = left < 0 !== right < 0;
  const a = new Asm();
  load(a, 1, dividend, `n = ${dividend}`);
  load(a, 2, divisor, `d = ${divisor}`);
  load(a, 3, 0, 'q = 0');
  load(a, 6, 0, 'zero');
  a.label('loop');
  // Stop when n < d. Compute n - d; if n == d, result 0 and we still subtract once.
  // If n < d, n - d is negative. We cannot branch on sign. 
  // Alternative: precompute quotient in JS? No — the core must do the work.
  // Loop a fixed max? dividend steps at most.
  // Count down: while n >= d.
  // Trick: add 0 and use equality chain is too slow.
  // I'll iterate divisor multiples: r5 starts at d, while r5 <= n: if we can...
  // Practical approach used here: repeat `dividend` times max, each time:
  //   if n == 0 halt path
  // Instead generate the exact number of successful subtractions? That would bake the answer in.
  // Real loop:
  // Since values are non-negative and small, compare by subtracting and checking if we wrapped past zero
  // using the fact Int32 subtraction goes negative. Then ADD back if negative and stop.
  // Branch on negative: XOR with sign? 
  // Check negative: r4 < 0 means (r4 >> 31). No shift opcode.
  // AND with 0 isn't sign.
  // I'll add no new opcode. Use repeated subtraction counted by equality to zero only when dividend is multiple.
  // For general remainder:
  //   r4 = n
  //   loop: if r4 == 0: divisible path already handled
  // I'll implement modulo by subtraction until r4 < d by walking r4 down by 1 and counting — too slow.
  // Add a compare helper using the existing SUB and a software sign check:
  //   negative numbers in this sim are two's complement. 
  //   BEQ/BNE only test equality.
  // I'll generate a loop that subtracts while a counter of remaining possible subtractions... 
  //   max iterations = dividend. Each iteration:
  //   if n == 0: goto done
  //   n = n - 1; but that's not division.
  // Correct educational loop with only BEQ:
  //   for q from 0..dividend:
  //     if n == 0: done exact
  //     if n < d: done
  // To test n < d without compare: 
  //   t = n
  //   repeat d times: if t==0 then n < d; else t--
  //   if loop finished, n >= d, subtract d, q++
  a.label('outer');
  a.jump('BEQ', 'done', 1, 6);
  load(a, 4, divisor, 'probe = d');
  a.emit({ op: 'ADDI', rd: 5, rs1: 1, imm: 0, label: 't = n' });
  a.label('probe');
  a.jump('BEQ', 'less', 5, 6);
  a.emit({ op: 'ADDI', rd: 5, rs1: 5, imm: -1, label: 't--' });
  a.emit({ op: 'ADDI', rd: 4, rs1: 4, imm: -1, label: 'probe--' });
  a.jump('BNE', 'probe', 4, 6);
  // probe reached 0 and t did not: n >= d
  a.emit({ op: 'SUB', rd: 1, rs1: 1, rs2: 2, label: 'n -= d' });
  a.emit({ op: 'ADDI', rd: 3, rs1: 3, imm: 1, label: 'q++' });
  a.jump('JMP', 'outer');
  a.label('less');
  a.label('done');
  if (negative) a.emit({ op: 'SUB', rd: 3, rs1: 0, rs2: 3, label: 'negate quotient' });
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

export function arithProgram(op: string, left: number, right: number): Instruction[] {
  if (op === '+') return addProgram(left, right);
  if (op === '-') return subProgram(left, right);
  if (op === '*') return mulProgram(left, right);
  if (op === '/') return divProgram(left, right);
  if (op === '^') return powProgram(left, right);
  throw new Error(`Unsupported operation ${op}`);
}

export function powProgram(base: number, exp: number): Instruction[] {
  if (!Number.isInteger(exp) || exp < 0) throw new Error('Exponent must be a non-negative integer');
  let value = 1;
  // Build by repeated multiply programs concatenated — each multiply uses registers from scratch after reload.
  // Simpler: one core computes power by repeated multiplication loops.
  const a = new Asm();
  load(a, 3, 1, 'acc = 1');
  load(a, 7, exp, `left = ${exp}`);
  a.label('pow');
  a.jump('BEQ', 'pdone', 7, 0);
  // acc = acc * base, via repeated add into r3, using r8 as temp product
  a.emit({ op: 'ADDI', rd: 1, rs1: 3, imm: 0, label: 'multiplicand = acc' });
  load(a, 2, Math.abs(base), `count = ${Math.abs(base)}`);
  load(a, 3, 0, 'acc = 0');
  a.label('mul');
  a.jump('BEQ', 'muldone', 2, 0);
  a.emit({ op: 'ADD', rd: 3, rs1: 3, rs2: 1, label: 'acc += multiplicand' });
  a.emit({ op: 'ADDI', rd: 2, rs1: 2, imm: -1, label: 'count--' });
  a.jump('JMP', 'mul');
  a.label('muldone');
  a.emit({ op: 'ADDI', rd: 7, rs1: 7, imm: -1, label: 'left--' });
  a.jump('JMP', 'pow');
  a.label('pdone');
  if (base < 0 && exp % 2 === 1) a.emit({ op: 'SUB', rd: 3, rs1: 0, rs2: 3, label: 'negative base, odd exponent' });
  a.emit({ op: 'HALT', label: 'done' });
  void value;
  return a.finish();
}

export function primeProgram(start: number, end: number, storeBase = 0x400): Instruction[] {
  const a = new Asm();
  load(a, 1, start, `n = ${start}`);
  load(a, 2, end + 1, `stop = ${end + 1}`);
  load(a, 3, 0, 'primes = 0');
  load(a, 9, 0, 'zero');
  load(a, 10, 1, 'one');
  a.label('next');
  a.jump('BEQ', 'halt', 1, 2);
  a.jump('BEQ', 'skip', 1, 9);
  a.jump('BEQ', 'skip', 1, 10);
  load(a, 4, 2, 'd = 2');
  a.label('divloop');
  // sq = d * d
  a.emit({ op: 'ADDI', rd: 6, rs1: 0, imm: 0, label: 'sq = 0' });
  a.emit({ op: 'ADDI', rd: 7, rs1: 4, imm: 0, label: 'k = d' });
  a.label('square');
  a.jump('BEQ', 'sqdone', 7, 9);
  a.emit({ op: 'ADD', rd: 6, rs1: 6, rs2: 4, label: 'sq += d' });
  a.emit({ op: 'ADDI', rd: 7, rs1: 7, imm: -1, label: 'k--' });
  a.jump('JMP', 'square');
  a.label('sqdone');
  // If sq > n, no divisor was found and n is prime.
  a.emit({ op: 'ADDI', rd: 8, rs1: 6, imm: 0, label: 'left = sq' });
  a.emit({ op: 'ADDI', rd: 7, rs1: 1, imm: 0, label: 'right = n' });
  a.label('cmp');
  a.jump('BEQ', 'sq_done', 8, 9);
  a.jump('BEQ', 'prime', 7, 9);
  a.emit({ op: 'ADDI', rd: 8, rs1: 8, imm: -1, label: 'left--' });
  a.emit({ op: 'ADDI', rd: 7, rs1: 7, imm: -1, label: 'right--' });
  a.jump('JMP', 'cmp');
  a.label('sq_done');
  // sq <= n. If n % d == 0, composite.
  a.emit({ op: 'ADDI', rd: 5, rs1: 1, imm: 0, label: 'r = n' });
  a.label('sub');
  a.jump('BEQ', 'composite', 5, 9);
  a.emit({ op: 'ADDI', rd: 8, rs1: 4, imm: 0, label: 'steps = d' });
  a.emit({ op: 'ADDI', rd: 7, rs1: 5, imm: 0, label: 't = r' });
  a.label('probe');
  a.jump('BEQ', 'nodiv', 7, 9);
  a.emit({ op: 'ADDI', rd: 7, rs1: 7, imm: -1, label: 't--' });
  a.emit({ op: 'ADDI', rd: 8, rs1: 8, imm: -1, label: 'steps--' });
  a.jump('BNE', 'probe', 8, 9);
  a.emit({ op: 'SUB', rd: 5, rs1: 5, rs2: 4, label: 'r -= d' });
  a.jump('JMP', 'sub');
  a.label('nodiv');
  a.emit({ op: 'ADDI', rd: 4, rs1: 4, imm: 1, label: 'd++' });
  a.jump('JMP', 'divloop');
  a.label('composite');
  a.jump('JMP', 'skip');
  a.label('prime');
  a.emit({ op: 'ADDI', rd: 3, rs1: 3, imm: 1, label: 'primes++' });
  a.emit({ op: 'ADDI', rd: 12, rs1: 3, imm: 0, label: 'slot' });
  a.emit({ op: 'ADD', rd: 12, rs1: 12, rs2: 12, label: '×2' });
  a.emit({ op: 'ADD', rd: 12, rs1: 12, rs2: 12, label: '×4' });
  a.emit({ op: 'ADDI', rd: 12, rs1: 12, imm: storeBase, label: 'addr' });
  a.emit({ op: 'ST', rs1: 12, rs2: 1, imm: 0, label: 'store prime' });
  a.label('skip');
  a.emit({ op: 'ADDI', rd: 1, rs1: 1, imm: 1, label: 'n++' });
  a.jump('JMP', 'next');
  a.label('halt');
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

export function fibProgram(terms: number): Instruction[] {
  const a = new Asm();
  const n = Math.max(1, Math.min(24, terms | 0));
  load(a, 1, 0, 'a = 0');
  load(a, 2, 1, 'b = 1');
  load(a, 3, n, `left = ${n}`);
  load(a, 4, 0x500, 'ptr');
  a.label('loop');
  a.jump('BEQ', 'done', 3, 0);
  a.emit({ op: 'ST', rs1: 4, rs2: 1, imm: 0, label: 'store term' });
  a.emit({ op: 'ADD', rd: 5, rs1: 1, rs2: 2, label: 'next = a + b' });
  a.emit({ op: 'ADDI', rd: 1, rs1: 2, imm: 0, label: 'a = b' });
  a.emit({ op: 'ADDI', rd: 2, rs1: 5, imm: 0, label: 'b = next' });
  a.emit({ op: 'ADDI', rd: 4, rs1: 4, imm: 4, label: 'ptr += 4' });
  a.emit({ op: 'ADDI', rd: 3, rs1: 3, imm: -1, label: 'left--' });
  a.jump('JMP', 'loop');
  a.label('done');
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

/** One matrix output cell. aRow and bCol are the values to multiply-add. Result in r3. */
export function dotProgram(pairs: Array<[number, number]>): Instruction[] {
  const a = new Asm();
  load(a, 3, 0, 'cell = 0');
  pairs.forEach(([x, y], i) => {
    load(a, 1, x, `a${i} = ${x}`);
    load(a, 2, Math.abs(y), `b${i} = ${Math.abs(y)}`);
    load(a, 6, 0, 'prod = 0');
    a.label(`m${i}`);
    a.jump('BEQ', `md${i}`, 2, 0);
    a.emit({ op: 'ADD', rd: 6, rs1: 6, rs2: 1, label: 'prod += a' });
    a.emit({ op: 'ADDI', rd: 2, rs1: 2, imm: -1, label: 'count--' });
    a.jump('JMP', `m${i}`);
    a.label(`md${i}`);
    if (y < 0) a.emit({ op: 'SUB', rd: 6, rs1: 0, rs2: 6, label: 'negate prod' });
    a.emit({ op: 'ADD', rd: 3, rs1: 3, rs2: 6, label: 'cell += prod' });
  });
  a.emit({ op: 'HALT', label: 'done' });
  return a.finish();
}

export function parkedProgram(): Instruction[] {
  const a = new Asm();
  a.emit({ op: 'HALT', label: 'idle' });
  return a.finish();
}

import { FLAG, STATUS, SYSCALL, u32, i32 } from './constants.js';
import { Component } from './component.js';
import { OP, decode, formatInsn } from './isa.js';

const GPR = 16;

export class Wayne32 extends Component {
  constructor(bus) {
    super({ id: 'cpu', name: 'WAYNE-32', type: 'cpu' });
    this.bus = bus;
    this.gpr = new Int32Array(GPR);
    this.pc = 0;
    this.sp = 0;
    this.ir = 0;
    this.flags = FLAG.S;
    this.mode = 'supervisor';
    this.halted = true;
    this.cycles = 0;
    this.retired = 0;
    this.instructionLimit = Number.MAX_SAFE_INTEGER;
    this.userBudget = 0;
    this.breakpoints = new Set();
    this.watchpoints = new Set();
    this.trace = [];
    this.maxTrace = 2000;
    this.traceEnabled = false;
    this.irqPending = null;
    this.kernelBase = 0x00010000;
    this.userBase = 0x00040000;
    this.mmioBase = 0x00f00000;
    this.lineMap = [];
    this.currentLine = null;
    this.syscallHandler = null;
    this.saved = null;
  }

  reset() {
    super.reset();
    this.gpr.fill(0);
    this.pc = 0;
    this.sp = 0;
    this.ir = 0;
    this.flags = FLAG.S;
    this.mode = 'supervisor';
    this.halted = true;
    this.cycles = 0;
    this.retired = 0;
    this.userBudget = 0;
    this.trace = [];
    this.irqPending = null;
    this.currentLine = null;
    this.saved = null;
  }

  setLineMap(map) {
    this.lineMap = map || [];
  }

  boot(pc, sp) {
    this.pc = pc >>> 0;
    this.sp = sp >>> 0;
    this.halted = false;
    this.mode = 'supervisor';
    this.flags |= FLAG.S;
    this.status = STATUS.ACTIVE;
  }

  setFlag(bit, on) {
    if (on) this.flags |= bit;
    else this.flags &= ~bit;
  }

  hasFlag(bit) {
    return (this.flags & bit) !== 0;
  }

  setZN(value) {
    const v = i32(value);
    this.setFlag(FLAG.Z, v === 0);
    this.setFlag(FLAG.N, v < 0);
  }

  readMem(addr, size = 4) {
    this.checkAccess(addr, size, false);
    const txn = this.bus.transact({ source: 'cpu', op: 'read', addr, size });
    this.cycles += 1;
    return txn.result >>> 0;
  }

  writeMem(addr, value, size = 4) {
    this.checkAccess(addr, size, true);
    this.bus.transact({ source: 'cpu', op: 'write', addr, payload: value, size });
    this.cycles += 1;
    if (this.watchpoints.has(addr >>> 0)) this.halted = true;
  }

  checkAccess(addr, _size, write) {
    if (this.mode === 'user') {
      if (addr >= this.mmioBase) throw new Error('user mode cannot access MMIO');
      if (addr < this.userBase) throw new Error('user mode cannot access kernel memory');
    }
    if (write && addr < 0x10000) throw new Error('ROM is read-only');
  }

  push(value) {
    this.sp = (this.sp - 4) >>> 0;
    this.writeMem(this.sp, value);
  }

  pop() {
    const value = this.readMem(this.sp);
    this.sp = (this.sp + 4) >>> 0;
    return value;
  }

  requestIrq(vector) {
    if (this.mode === 'user' && !this.hasFlag(FLAG.I)) return;
    if (this.irqPending === null) this.irqPending = vector;
  }

  enterInterrupt(vector) {
    this.saved = { pc: this.pc, flags: this.flags, mode: this.mode };
    this.mode = 'supervisor';
    this.flags |= FLAG.S;
    this.push(this.saved.flags);
    this.push(this.saved.pc);
    this.flags &= ~FLAG.I;
    const table = 0x00000100 + vector * 4;
    const handler = this.readMem(table);
    if (handler) this.pc = handler;
    else this.pc = 0x00000200;
  }

  step() {
    if (this.halted) return null;
    if (this.retired >= this.instructionLimit) {
      this.halted = true;
      this.fail('instruction limit reached');
      return null;
    }
    if (this.mode === 'user') {
      this.userBudget += 1;
      if (this.userBudget > 200000) {
        this.halted = true;
        this.fail('user execution limit');
        return null;
      }
    }
    if (this.irqPending !== null && this.hasFlag(FLAG.I)) {
      const vector = this.irqPending;
      this.irqPending = null;
      this.enterInterrupt(vector);
    }
    if (this.breakpoints.has(this.pc >>> 0)) {
      this.halted = true;
      return null;
    }
    const word = this.readMem(this.pc);
    this.ir = word;
    const insn = decode(word);
    const pc = this.pc;
    this.pc = (this.pc + 4) >>> 0;
    this.execute(insn);
    this.cycles += 1;
    this.retired += 1;
    if (!this.traceEnabled) return { cycle: this.cycles, pc, word };
    const line = this.lineMap.find((row) => pc >= row.start && pc < row.end);
    this.currentLine = line || null;
    const entry = {
      cycle: this.cycles,
      pc,
      word,
      text: formatInsn(insn),
      line: line ? line.line : null,
      source: line ? line.source : null
    };
    this.trace.push(entry);
    if (this.trace.length > this.maxTrace) this.trace.shift();
    return entry;
  }

  run(max = 10000) {
    let n = 0;
    while (!this.halted && n < max) {
      const before = this.pc;
      this.step();
      n += 1;
      if (this.halted && this.breakpoints.has(before)) break;
    }
    return n;
  }

  execute(insn) {
    const rd = insn.rd;
    const rs = this.gpr[insn.rs] | 0;
    const rt = this.gpr[insn.rt] | 0;
    const imm = insn.imm18 | 0;
    switch (insn.op) {
      case OP.NOP:
        break;
      case OP.ADD:
        this.gpr[rd] = (rs + rt) | 0;
        this.setZN(this.gpr[rd]);
        break;
      case OP.SUB:
        this.gpr[rd] = (rs - rt) | 0;
        this.setZN(this.gpr[rd]);
        break;
      case OP.MUL:
        this.gpr[rd] = Math.imul(rs, rt);
        this.setZN(this.gpr[rd]);
        break;
      case OP.DIV:
        if (rt === 0) throw new Error('division by zero');
        this.gpr[rd] = (rs / rt) | 0;
        this.setZN(this.gpr[rd]);
        break;
      case OP.MOD:
        if (rt === 0) throw new Error('division by zero');
        this.gpr[rd] = rs % rt;
        this.setZN(this.gpr[rd]);
        break;
      case OP.AND:
        this.gpr[rd] = rs & rt;
        this.setZN(this.gpr[rd]);
        break;
      case OP.OR:
        this.gpr[rd] = rs | rt;
        this.setZN(this.gpr[rd]);
        break;
      case OP.XOR:
        this.gpr[rd] = rs ^ rt;
        this.setZN(this.gpr[rd]);
        break;
      case OP.NOT:
        this.gpr[rd] = ~rs;
        this.setZN(this.gpr[rd]);
        break;
      case OP.SHL:
        this.gpr[rd] = rs << (rt & 31);
        this.setZN(this.gpr[rd]);
        break;
      case OP.SHR:
        this.gpr[rd] = rs >>> (rt & 31);
        this.setZN(this.gpr[rd]);
        break;
      case OP.ADDI:
        this.gpr[rd] = (rs + imm) | 0;
        this.setZN(this.gpr[rd]);
        break;
      case OP.LOAD:
        this.gpr[rd] = this.readMem((rs + imm) >>> 0) | 0;
        break;
      case OP.LOADB:
        this.gpr[rd] = this.readMem((rs + imm) >>> 0, 1);
        break;
      case OP.STORE:
        this.writeMem((rs + imm) >>> 0, this.gpr[rd]);
        break;
      case OP.STOREB:
        this.writeMem((rs + imm) >>> 0, this.gpr[rd], 1);
        break;
      case OP.MOV:
        this.gpr[rd] = rs;
        break;
      case OP.MOVI:
        this.gpr[rd] = imm;
        break;
      case OP.LUI:
        this.gpr[rd] = (imm << 14) | 0;
        break;
      case OP.CMP: {
        const diff = (rs - rt) | 0;
        this.setZN(diff);
        this.setFlag(FLAG.C, (rs >>> 0) < (rt >>> 0));
        break;
      }
      case OP.TEST:
        this.setZN(rs & rt);
        break;
      case OP.JMP:
        this.pc = insn.addr26;
        break;
      case OP.JZ:
        if (this.hasFlag(FLAG.Z)) this.pc = insn.addr26;
        break;
      case OP.JNZ:
        if (!this.hasFlag(FLAG.Z)) this.pc = insn.addr26;
        break;
      case OP.JC:
        if (this.hasFlag(FLAG.C)) this.pc = insn.addr26;
        break;
      case OP.JNC:
        if (!this.hasFlag(FLAG.C)) this.pc = insn.addr26;
        break;
      case OP.JR:
        this.pc = rs >>> 0;
        break;
      case OP.JZR:
        if (this.hasFlag(FLAG.Z)) this.pc = rs >>> 0;
        break;
      case OP.JNZR:
        if (!this.hasFlag(FLAG.Z)) this.pc = rs >>> 0;
        break;
      case OP.CALL:
        this.push(this.pc);
        this.pc = insn.addr26;
        break;
      case OP.CALLR:
        this.push(this.pc);
        this.pc = rs >>> 0;
        break;
      case OP.RET:
        this.pc = this.pop() >>> 0;
        break;
      case OP.HALT:
        this.halted = true;
        this.status = STATUS.IDLE;
        break;
      case OP.PUSH:
        this.push(rs);
        break;
      case OP.POP:
        this.gpr[rd] = this.pop() | 0;
        break;
      case OP.INT:
        this.enterInterrupt(imm & 0xff);
        break;
      case OP.IRET: {
        this.pc = this.pop() >>> 0;
        this.flags = this.pop() >>> 0;
        this.mode = this.hasFlag(FLAG.S) ? 'supervisor' : 'user';
        break;
      }
      case OP.SYSCALL:
        this.doSyscall();
        break;
      default:
        throw new Error(`illegal opcode ${insn.op}`);
    }
  }

  doSyscall() {
    const savedFlags = this.flags;
    const savedPc = this.pc;
    this.mode = 'supervisor';
    this.flags |= FLAG.S;
    const vector = this.readMem(0x00000180);
    if (vector) {
      this.push(savedFlags);
      this.push(savedPc);
      this.pc = vector >>> 0;
      return;
    }
    if (this.syscallHandler) {
      this.syscallHandler(this);
      return;
    }
    if ((this.gpr[0] | 0) === SYSCALL.EXIT) {
      this.halted = true;
      this.status = STATUS.IDLE;
    }
  }

  inspect() {
    return {
      ...super.inspect(),
      pc: this.pc,
      sp: this.sp,
      ir: this.ir,
      flags: this.flags,
      mode: this.mode,
      halted: this.halted,
      cycles: this.cycles,
      retired: this.retired,
      registers: Array.from(this.gpr),
      current: this.trace[this.trace.length - 1] || null,
      line: this.currentLine,
      breakpoints: [...this.breakpoints],
      watchpoints: [...this.watchpoints],
      irqPending: this.irqPending
    };
  }
}

export function regName(n) {
  return `r${n}`;
}

export { u32 };

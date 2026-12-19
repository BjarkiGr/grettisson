/** Safe parser and compiler for a tiny teaching language. No eval. */

import { assemble } from '../../8-bit/js/programs.js';
import { createCpu, snapshot, stepCpu } from '../../8-bit/js/sim.js';

export const EXAMPLES = {
  add: 'result = 5 + 3\nprint(result)',
  chain: 'a = 7\nb = 4\nresult = a + b\nprint(result)',
  arith: 'result = (5 + 3) * 2\nprint(result)'
};

export function tokenize(source) {
  const tokens = [];
  const re = /\s*([A-Za-z_][A-Za-z0-9_]*|\d+|[()+\-*/=,]|\n)/y;
  let i = 0;
  while (i < source.length) {
    re.lastIndex = i;
    const match = re.exec(source);
    if (!match) throw new Error(`Unexpected character at ${i}: ${source[i]}`);
    const text = match[1];
    i = re.lastIndex;
    if (text === '\n') {
      tokens.push({ type: 'nl', value: text });
      continue;
    }
    if (/^\d+$/.test(text)) tokens.push({ type: 'number', value: Number(text) });
    else if (/^[A-Za-z_]/.test(text)) tokens.push({ type: text === 'print' ? 'print' : 'name', value: text });
    else tokens.push({ type: text, value: text });
  }
  tokens.push({ type: 'eof', value: '' });
  return tokens.filter((token, idx, arr) => token.type !== 'nl' || (idx > 0 && arr[idx - 1].type !== 'nl'));
}

export function parse(source) {
  const tokens = tokenize(source).filter((token) => token.type !== 'nl');
  let i = 0;
  const peek = () => tokens[i];
  const eat = (type) => {
    const token = tokens[i];
    if (token.type !== type) throw new Error(`Expected ${type}, got ${token.type}`);
    i += 1;
    return token;
  };

  function parseExpr() {
    let node = parseTerm();
    while (peek().type === '+' || peek().type === '-') {
      const op = eat(peek().type).type;
      node = { kind: 'binary', op, left: node, right: parseTerm() };
    }
    return node;
  }

  function parseTerm() {
    let node = parseFactor();
    while (peek().type === '*' || peek().type === '/') {
      const op = eat(peek().type).type;
      node = { kind: 'binary', op, left: node, right: parseFactor() };
    }
    return node;
  }

  function parseFactor() {
    const token = peek();
    if (token.type === 'number') {
      eat('number');
      return { kind: 'number', value: token.value };
    }
    if (token.type === 'name') {
      eat('name');
      return { kind: 'name', value: token.value };
    }
    if (token.type === '(') {
      eat('(');
      const node = parseExpr();
      eat(')');
      return node;
    }
    throw new Error(`Unexpected token ${token.type}`);
  }

  const body = [];
  while (peek().type !== 'eof') {
    if (peek().type === 'print') {
      eat('print');
      eat('(');
      const expr = parseExpr();
      eat(')');
      body.push({ kind: 'print', expr });
    } else if (peek().type === 'name') {
      const name = eat('name').value;
      eat('=');
      body.push({ kind: 'assign', name, expr: parseExpr() });
    } else {
      throw new Error(`Unexpected statement ${peek().type}`);
    }
  }
  return { kind: 'program', body };
}

export function interpret(ast) {
  const env = {};
  const output = [];
  function ev(node) {
    if (node.kind === 'number') return node.value;
    if (node.kind === 'name') {
      if (!(node.value in env)) throw new Error(`Unknown variable ${node.value}`);
      return env[node.value];
    }
    const left = ev(node.left);
    const right = ev(node.right);
    if (node.op === '+') return left + right;
    if (node.op === '-') return left - right;
    if (node.op === '*') return left * right;
    if (node.op === '/') {
      if (right === 0) throw new Error('Division by zero');
      return Math.trunc(left / right);
    }
    throw new Error(`Unknown operator ${node.op}`);
  }
  for (const stmt of ast.body) {
    if (stmt.kind === 'assign') env[stmt.name] = ev(stmt.expr);
    else output.push(ev(stmt.expr));
  }
  return { env, output };
}

export function toIR(ast) {
  const lines = [];
  let temp = 1;
  function walk(node) {
    if (node.kind === 'number') return String(node.value);
    if (node.kind === 'name') return node.value;
    const left = walk(node.left);
    const right = walk(node.right);
    const name = `t${temp++}`;
    lines.push(`${name} = ${left} ${node.op} ${right}`);
    return name;
  }
  for (const stmt of ast.body) {
    if (stmt.kind === 'assign') lines.push(`${stmt.name} = ${walk(stmt.expr)}`);
    else lines.push(`print ${walk(stmt.expr)}`);
  }
  return lines;
}

export function compile(ast) {
  const vars = {};
  let nextAddr = 0x40;
  const addrOf = (name) => {
    if (!(name in vars)) {
      vars[name] = nextAddr++;
      if (nextAddr > 0x70) throw new Error('Too many variables for the educational CPU');
    }
    return vars[name];
  };
  const lines = [];
  function load(node, dest) {
    if (node.kind === 'number') {
      if (node.value < 0 || node.value > 255) throw new Error('This teaching CPU uses 8-bit values 0–255');
      lines.push(`LDI ${node.value}`);
      if (dest) lines.push(`STA ${dest}`);
      return;
    }
    if (node.kind === 'name') {
      lines.push(`LDA ${addrOf(node.value)}`);
      if (dest) lines.push(`STA ${dest}`);
      return;
    }
    if (node.op === '+' || node.op === '-') {
      load(node.left);
      lines.push(`STA ${addrOf('_lhs')}`);
      load(node.right);
      lines.push(`LDB ${addrOf('_lhs')}`);
      // After LDB, B holds left and A holds right. ADD/SUB compute A-B or A+B, so swap.
      lines.push('STA ' + addrOf('_rhs'));
      lines.push('LDA ' + addrOf('_lhs'));
      lines.push('LDB ' + addrOf('_rhs'));
      lines.push(node.op === '+' ? 'ADD' : 'SUB');
      if (dest) lines.push(`STA ${dest}`);
      return;
    }
    if (node.op === '*') {
      const left = addrOf('_mulL');
      const right = addrOf('_mulR');
      const acc = addrOf('_mulA');
      const id = lines.length;
      const loop = `MUL_LOOP_${id}`;
      const done = `MUL_DONE_${id}`;
      load(node.left, left);
      load(node.right, right);
      lines.push('LDI 0');
      lines.push(`STA ${acc}`);
      lines.push(`LDA ${right}`);
      lines.push(`JZ ${done}`);
      lines.push(`${loop}:`);
      lines.push(`LDA ${acc}`);
      lines.push(`LDB ${left}`);
      lines.push('ADD');
      lines.push(`STA ${acc}`);
      lines.push(`LDA ${right}`);
      lines.push('LDB 80');
      lines.push('SUB');
      lines.push(`STA ${right}`);
      lines.push(`JZ ${done}`);
      lines.push(`JMP ${loop}`);
      lines.push(`${done}:`);
      lines.push(`LDA ${acc}`);
      if (dest) lines.push(`STA ${dest}`);
      return;
    }
    if (node.op === '/') {
      throw new Error('Division is available in the interpreter, but this first compiler maps +, - and * onto the 8-bit CPU.');
    }
    throw new Error(`Cannot compile ${node.op}`);
  }

  for (const stmt of ast.body) {
    if (stmt.kind === 'assign') load(stmt.expr, addrOf(stmt.name));
    else {
      load(stmt.expr);
      lines.push('OUT');
    }
  }
  lines.push('HLT');
  return { assembly: lines.join('\n'), vars };
}

export function machineFromAssembly(assembly) {
  const assembled = assemble(assembly);
  return {
    listing: assembled.listing,
    bytes: assembled.bytes.slice(0, assembled.length),
    image: assembled.bytes
  };
}

export function runCpu(image, limit = 20000) {
  const cpu = createCpu(image);
  const trace = [];
  const output = [];
  for (let i = 0; i < limit && !cpu.halted; i++) {
    stepCpu(cpu);
    const snap = snapshot(cpu);
    trace.push(snap);
    if (snap.lastWrite === 'out') output.push(snap.out);
  }
  if (!cpu.halted) throw new Error('CPU did not halt');
  return { output, trace, cycles: cpu.cycles };
}

export function pipeline(source) {
  const tokens = tokenize(source);
  const ast = parse(source);
  const interpreted = interpret(ast);
  const ir = toIR(ast);
  const compiled = compile(ast);
  const machine = machineFromAssembly(compiled.assembly);
  const executed = runCpu(machine.image);
  return { tokens, ast, interpreted, ir, compiled, machine, executed };
}

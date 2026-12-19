import { assemble } from './assembler.js';

const KEYWORDS = new Set(['let', 'if', 'else', 'end', 'while', 'fn', 'return', 'print', 'input', 'true', 'false']);

export function tokenize(source) {
  const tokens = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const push = (type, value, l, c) => tokens.push({ type, value, line: l, col: c });
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\n') { push('nl', '\n', line, col); i += 1; line += 1; col = 1; continue; }
    if (ch === ' ' || ch === '\t' || ch === '\r') { i += 1; col += 1; continue; }
    if (ch === '#') { while (i < source.length && source[i] !== '\n') { i += 1; col += 1; } continue; }
    if (ch === '"') {
      const l = line; const c = col; i += 1; col += 1;
      let value = '';
      while (i < source.length && source[i] !== '"') {
        if (source[i] === '\n') throw error('unterminated string', line, col);
        value += source[i]; i += 1; col += 1;
      }
      if (source[i] !== '"') throw error('unterminated string', l, c);
      i += 1; col += 1;
      push('string', value, l, c);
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const l = line; const c = col; let value = '';
      while (i < source.length && /[0-9]/.test(source[i])) { value += source[i]; i += 1; col += 1; }
      push('number', Number(value), l, c);
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const l = line; const c = col; let value = '';
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) { value += source[i]; i += 1; col += 1; }
      push(KEYWORDS.has(value) ? value : 'ident', value, l, c);
      continue;
    }
    const two = source.slice(i, i + 2);
    if (['==', '!=', '<=', '>='].includes(two)) { push('op', two, line, col); i += 2; col += 2; continue; }
    if ('+-*/%<>=(),'.includes(ch)) { push('op', ch, line, col); i += 1; col += 1; continue; }
    throw error(`unexpected character ${ch}`, line, col);
  }
  push('eof', '', line, col);
  return tokens;
}

function error(message, line, col) {
  const err = new Error(`${message} at ${line}:${col}`);
  err.line = line;
  err.col = col;
  return err;
}

export function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const eat = (type, value) => {
    const tok = tokens[p];
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw error(`expected ${value || type}`, tok.line, tok.col);
    }
    p += 1;
    return tok;
  };
  const skipNl = () => { while (peek().type === 'nl') p += 1; };
  const parseProgram = () => {
    const body = [];
    skipNl();
    while (peek().type !== 'eof') {
      body.push(parseStmt());
      skipNl();
    }
    return { type: 'program', body };
  };
  const parseStmt = () => {
    const tok = peek();
    if (tok.type === 'let') {
      p += 1;
      const name = eat('ident').value;
      eat('op', '=');
      return { type: 'let', name, expr: parseExpr(), line: tok.line };
    }
    if (tok.type === 'if') {
      p += 1;
      const cond = parseExpr();
      skipNl();
      const thenBody = parseBlock(['else', 'end']);
      let elseBody = [];
      if (peek().type === 'else') { p += 1; skipNl(); elseBody = parseBlock(['end']); }
      eat('end');
      return { type: 'if', cond, thenBody, elseBody, line: tok.line };
    }
    if (tok.type === 'while') {
      p += 1;
      const cond = parseExpr();
      skipNl();
      const body = parseBlock(['end']);
      eat('end');
      return { type: 'while', cond, body, line: tok.line };
    }
    if (tok.type === 'fn') {
      p += 1;
      const name = eat('ident').value;
      eat('op', '(');
      const params = [];
      if (!(peek().type === 'op' && peek().value === ')')) {
        params.push(eat('ident').value);
        while (peek().type === 'op' && peek().value === ',') { p += 1; params.push(eat('ident').value); }
      }
      eat('op', ')');
      skipNl();
      const body = parseBlock(['end']);
      eat('end');
      return { type: 'fn', name, params, body, line: tok.line };
    }
    if (tok.type === 'return') {
      p += 1;
      const expr = peek().type === 'nl' || peek().type === 'eof' ? { type: 'number', value: 0 } : parseExpr();
      return { type: 'return', expr, line: tok.line };
    }
    if (tok.type === 'print') {
      p += 1;
      return { type: 'print', expr: parseExpr(), line: tok.line };
    }
    if (tok.type === 'ident') {
      const name = tok.value;
      p += 1;
      if (peek().type === 'op' && peek().value === '=') {
        p += 1;
        return { type: 'assign', name, expr: parseExpr(), line: tok.line };
      }
      if (peek().type === 'op' && peek().value === '(') {
        p -= 1;
        return { type: 'exprstmt', expr: parseExpr(), line: tok.line };
      }
      const args = [];
      while (peek().type !== 'nl' && peek().type !== 'eof') args.push(parseExpr());
      return { type: 'callstmt', name, args, line: tok.line };
    }
    throw error(`unexpected ${tok.value || tok.type}`, tok.line, tok.col);
  };
  const parseBlock = (stops) => {
    const body = [];
    skipNl();
    while (!stops.includes(peek().type) && peek().type !== 'eof') {
      body.push(parseStmt());
      skipNl();
    }
    return body;
  };
  const parseExpr = () => parseCompare();
  const parseCompare = () => {
    let left = parseAdd();
    while (peek().type === 'op' && ['==', '!=', '<', '>', '<=', '>='].includes(peek().value)) {
      const op = peek().value; p += 1;
      left = { type: 'binary', op, left, right: parseAdd() };
    }
    return left;
  };
  const parseAdd = () => {
    let left = parseMul();
    while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = peek().value; p += 1;
      left = { type: 'binary', op, left, right: parseMul() };
    }
    return left;
  };
  const parseMul = () => {
    let left = parseUnary();
    while (peek().type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = peek().value; p += 1;
      left = { type: 'binary', op, left, right: parseUnary() };
    }
    return left;
  };
  const parseUnary = () => {
    if (peek().type === 'op' && peek().value === '-') {
      p += 1;
      return { type: 'unary', op: '-', expr: parseUnary() };
    }
    return parsePrimary();
  };
  const parsePrimary = () => {
    const tok = peek();
    if (tok.type === 'number') { p += 1; return { type: 'number', value: tok.value, line: tok.line }; }
    if (tok.type === 'string') { p += 1; return { type: 'string', value: tok.value, line: tok.line }; }
    if (tok.type === 'true' || tok.type === 'false') { p += 1; return { type: 'number', value: tok.type === 'true' ? 1 : 0, line: tok.line }; }
    if (tok.type === 'input') { p += 1; return { type: 'input', line: tok.line }; }
    if (tok.type === 'ident') {
      p += 1;
      if (peek().type === 'op' && peek().value === '(') {
        p += 1;
        const args = [];
        if (!(peek().type === 'op' && peek().value === ')')) {
          args.push(parseExpr());
          while (peek().type === 'op' && peek().value === ',') { p += 1; args.push(parseExpr()); }
        }
        eat('op', ')');
        return { type: 'call', name: tok.value, args, line: tok.line };
      }
      return { type: 'var', name: tok.value, line: tok.line };
    }
    if (tok.type === 'op' && tok.value === '(') {
      p += 1;
      const expr = parseExpr();
      eat('op', ')');
      return expr;
    }
    throw error(`unexpected expression ${tok.value || tok.type}`, tok.line, tok.col);
  };
  return parseProgram();
}

export function compile(source) {
  const ast = parse(tokenize(source));
  const vars = new Map();
  const strings = [];
  const functions = new Map();
  let varBase = 0x00048000;
  const lines = [];
  const sourceLines = [];
  let currentFn = null;
  let currentLine = 1;
  const emit = (text) => {
    lines.push(text);
    sourceLines.push(currentLine);
  };
  const resolveName = (name) => {
    if (currentFn && currentFn.params.includes(name)) return `${currentFn.name}_${name}`;
    return name;
  };
  const slot = (name) => {
    const key = resolveName(name);
    if (!vars.has(key)) {
      vars.set(key, varBase);
      varBase += 4;
    }
    return vars.get(key);
  };
  const intern = (value) => {
    const label = `str_${strings.length}`;
    strings.push({ label, value });
    return label;
  };
  let labelId = 0;
  const label = (prefix) => `${prefix}_${labelId++}`;

  const emitExpr = (node) => {
    if (node.type === 'number') { emit(`LI r1, ${node.value | 0}`); return; }
    if (node.type === 'string') { emit(`LA r1, ${intern(node.value)}`); return; }
    if (node.type === 'var') {
      currentLine = node.line || currentLine;
      const resolved = resolveName(node.name);
      if (!vars.has(resolved) && !(currentFn && currentFn.params.includes(node.name)) && !functions.has(node.name)) {
        throw error(`unknown name ${node.name}`, node.line || 1, 1);
      }
      emit(`LI r2, ${slot(node.name)}`);
      emit('LOAD r1, r2, 0');
      return;
    }
    if (node.type === 'unary') {
      emitExpr(node.expr);
      emit('MOVI r2, 0');
      emit('SUB r1, r2, r1');
      return;
    }
    if (node.type === 'binary') {
      emitExpr(node.left);
      emit('PUSH r1');
      emitExpr(node.right);
      emit('POP r2');
      const op = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '%': 'MOD' }[node.op];
      if (op) { emit(`${op} r1, r2, r1`); return; }
      const yes = label('cmp');
      const end = label('cmpend');
      if (node.op === '==' || node.op === '!=') {
        emit('CMP r2, r1');
        emit(node.op === '==' ? `JZ ${yes}` : `JNZ ${yes}`);
      } else if (node.op === '<' || node.op === '>=') {
        emit('SUB r3, r2, r1');
        emit('MOVI r4, 31');
        emit('SHR r3, r3, r4');
        emit('MOVI r4, 1');
        emit('CMP r3, r4');
        emit(node.op === '<' ? `JZ ${yes}` : `JNZ ${yes}`);
      } else {
        emit('SUB r3, r1, r2');
        emit('MOVI r4, 31');
        emit('SHR r3, r3, r4');
        emit('MOVI r4, 1');
        emit('CMP r3, r4');
        emit(node.op === '>' ? `JZ ${yes}` : `JNZ ${yes}`);
      }
      emit(`JMP ${end}`);
      emit(`${yes}:`);
      emit('MOVI r1, 1');
      emit(`JMP ${end}_done`);
      emit(`${end}:`);
      emit('MOVI r1, 0');
      emit(`${end}_done:`);
      return;
    }
    if (node.type === 'call' || node.type === 'input') {
      emitCall(node.type === 'input' ? 'input' : node.name, node.args || []);
      return;
    }
    throw error('cannot compile expression', node.line || 1, 1);
  };

  const emitCall = (name, args) => {
    if (name === 'print') {
      const arg = args[0] || { type: 'string', value: '' };
      emitExpr(arg);
      if (arg.type !== 'string') emit('CALL itoa');
      emit('MOVI r0, 1');
      emit('SYSCALL');
      return;
    }
    if (name === 'clear_screen') {
      emit('MOVI r0, 9');
      emit('MOVI r1, 1');
      emit('MOVI r2, 0');
      emit('MOVI r3, 0');
      emit('MOVI r4, 0');
      emit('MOVI r5, 0');
      emit('LI r6, 0x0016181c');
      emit('MOVI r7, 0');
      emit('SYSCALL');
      emit('MOVI r0, 9');
      emit('MOVI r1, 11');
      emit('MOVI r7, 0');
      emit('SYSCALL');
      return;
    }
    if (name === 'draw_pixel') {
      emitExpr(args[0] || { type: 'number', value: 0 }); emit('PUSH r1');
      emitExpr(args[1] || { type: 'number', value: 0 }); emit('MOV r3, r1');
      emit('POP r2');
      emit('MOVI r0, 9'); emit('MOVI r1, 2');
      emit('MOVI r4, 0'); emit('MOVI r5, 0');
      emit('LI r6, 0x00ffb020'); emit('MOVI r7, 0');
      emit('SYSCALL');
      return;
    }
    if (name === 'draw_rect' || name === 'draw_line') {
      for (const arg of args) { emitExpr(arg); emit('PUSH r1'); }
      emit('POP r5'); emit('POP r4'); emit('POP r3'); emit('POP r2');
      emit('MOVI r0, 9');
      emit(name === 'draw_rect' ? 'MOVI r1, 5' : 'MOVI r1, 3');
      emit('LI r6, 0x00ffb020'); emit('MOVI r7, 0');
      emit('SYSCALL');
      return;
    }
    if (name === 'read_key') {
      emit('MOVI r0, 10'); emit('SYSCALL'); emit('MOV r1, r0');
      return;
    }
    if (name === 'play_tone') {
      emitExpr(args[0] || { type: 'number', value: 440 });
      emit('MOVI r0, 12'); emit('SYSCALL');
      return;
    }
    if (name === 'sleep') {
      const wait = label('sleep');
      emit('MOVI r0, 13'); emit('SYSCALL'); emit('MOV r5, r0');
      emit(`${wait}:`);
      emit('MOVI r0, 13'); emit('SYSCALL');
      emit('CMP r0, r5');
      emit(`JZ ${wait}`);
      return;
    }
    if (name === 'input') {
      emit('MOVI r0, 10'); emit('SYSCALL'); emit('MOV r1, r0');
      return;
    }
    const fn = functions.get(name);
    if (!fn) throw error(`unknown function ${name}`, 1, 1);
    for (const arg of args) { emitExpr(arg); emit('PUSH r1'); }
    for (let i = args.length - 1; i >= 0; i -= 1) {
      emit('POP r1');
      emit(`LI r2, ${slot(`${name}_${fn.params[i]}`)}`);
      emit('STORE r1, r2, 0');
    }
    emit(`CALL ${fn.label}`);
    emit('MOV r1, r0');
  };

  const emitStmt = (node) => {
    currentLine = node.line || currentLine;
    if (node.type === 'let' || node.type === 'assign') {
      emitExpr(node.expr);
      emit(`LI r2, ${slot(node.name)}`);
      emit('STORE r1, r2, 0');
      return;
    }
    if (node.type === 'print') {
      emitCall('print', [node.expr]);
      return;
    }
    if (node.type === 'exprstmt' || node.type === 'callstmt') {
      if (node.type === 'callstmt') emitCall(node.name, node.args);
      else emitExpr(node.expr);
      return;
    }
    if (node.type === 'if') {
      const otherwise = label('else');
      const end = label('endif');
      emitExpr(node.cond);
      emit('MOVI r2, 0');
      emit('CMP r1, r2');
      emit(`JZ ${otherwise}`);
      node.thenBody.forEach(emitStmt);
      emit(`JMP ${end}`);
      emit(`${otherwise}:`);
      node.elseBody.forEach(emitStmt);
      emit(`${end}:`);
      return;
    }
    if (node.type === 'while') {
      const start = label('while');
      const end = label('wend');
      emit(`${start}:`);
      emitExpr(node.cond);
      emit('MOVI r2, 0');
      emit('CMP r1, r2');
      emit(`JZ ${end}`);
      node.body.forEach(emitStmt);
      emit(`JMP ${start}`);
      emit(`${end}:`);
      return;
    }
    if (node.type === 'return') {
      emitExpr(node.expr);
      emit('MOV r0, r1');
      emit('RET');
      return;
    }
    if (node.type === 'fn') return;
  };

  for (const node of ast.body) {
    if (node.type === 'fn') functions.set(node.name, { ...node, label: `fn_${node.name}` });
  }
  emit('MOVI r0, 0');
  for (const node of ast.body) emitStmt(node);
  emit('MOVI r0, 0');
  emit('SYSCALL');
  emit('itoa:');
  emit('LI r2, 0x0004900f');
  emit('MOVI r3, 0');
  emit('STOREB r3, r2, 0');
  emit('ADDI r2, r2, -1');
  emit('MOVI r4, 0');
  emit('CMP r1, r4');
  emit('JNZ itoa_digits');
  emit('MOVI r3, 48');
  emit('STOREB r3, r2, 0');
  emit('MOV r1, r2');
  emit('RET');
  emit('itoa_digits:');
  emit('MOVI r5, 10');
  emit('itoa_loop:');
  emit('MOD r6, r1, r5');
  emit('DIV r1, r1, r5');
  emit('ADDI r6, r6, 48');
  emit('STOREB r6, r2, 0');
  emit('ADDI r2, r2, -1');
  emit('MOVI r4, 0');
  emit('CMP r1, r4');
  emit('JNZ itoa_loop');
  emit('ADDI r1, r2, 1');
  emit('RET');
  for (const fn of functions.values()) {
    currentFn = fn;
    currentLine = fn.line || 1;
    emit(`${fn.label}:`);
    fn.body.forEach(emitStmt);
    emit('MOVI r0, 0');
    emit('RET');
    currentFn = null;
  }
  for (const item of strings) {
    emit(`${item.label}:`);
    emit(`.ascii "${item.value.replace(/"/g, '')}"`);
  }
  const assembly = lines.join('\n');
  const assembled = assemble(assembly, 0x00040000);
  const sourceMap = assembled.listing.map((row) => ({
    pc: row.pc,
    assemblyLine: row.line,
    sourceLine: sourceLines[(row.line || 1) - 1] || null,
    text: row.text,
    source: row.source
  }));
  return { ast, assembly, bytes: assembled.bytes, listing: assembled.listing, labels: assembled.labels, sourceMap };
}

export const EXAMPLES = {
  hello: 'print "HELLO FROM BATSCRIPT"\n',
  arithmetic: 'let a = 6\nlet b = 7\nprint a * b\n',
  loop: 'let n = 0\nwhile n < 3\n  print n\n  n = n + 1\nend\n',
  graphics: 'clear_screen\ndraw_rect 40 40 80 40\ndraw_pixel 20 20\n',
  functions: 'fn add(a, b)\n  return a + b\nend\nprint add(6, 7)\n',
  branch: 'let n = 2\nif n == 2\n  print "yes"\nelse\n  print "no"\nend\n'
};

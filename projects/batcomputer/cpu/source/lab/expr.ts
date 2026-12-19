/** Safe expression parser. No eval. Supports + - * / ^ and parentheses. */

export type ExprOp = '+' | '-' | '*' | '/' | '^';

export interface ExprNode {
  kind: 'num' | 'bin';
  value?: number;
  op?: ExprOp;
  left?: ExprNode;
  right?: ExprNode;
}

export interface FlatOp {
  id: number;
  op: ExprOp;
  left: number;
  right: number;
  result: number;
  text: string;
}

export function parseExpression(source: string): ExprNode {
  const tokens = tokenize(source);
  let i = 0;

  function peek(): string | undefined {
    return tokens[i];
  }
  function take(): string {
    const t = tokens[i++];
    if (t === undefined) throw new Error('Unexpected end of expression');
    return t;
  }

  function parseExpr(): ExprNode {
    let node = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = take() as ExprOp;
      node = { kind: 'bin', op, left: node, right: parseTerm() };
    }
    return node;
  }

  function parseTerm(): ExprNode {
    let node = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '×' || peek() === '÷') {
      const raw = take();
      const op: ExprOp = raw === '×' ? '*' : raw === '÷' ? '/' : (raw as ExprOp);
      node = { kind: 'bin', op, left: node, right: parsePower() };
    }
    return node;
  }

  function parsePower(): ExprNode {
    const left = parseUnary();
    if (peek() === '^') {
      take();
      return { kind: 'bin', op: '^', left, right: parsePower() };
    }
    return left;
  }

  function parseUnary(): ExprNode {
    if (peek() === '-') {
      take();
      const inner = parseUnary();
      return { kind: 'bin', op: '-', left: { kind: 'num', value: 0 }, right: inner };
    }
    if (peek() === '+') {
      take();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): ExprNode {
    const t = take();
    if (t === '(') {
      const node = parseExpr();
      if (take() !== ')') throw new Error('Missing )');
      return node;
    }
    if (!/^\d+$/.test(t)) throw new Error(`Use whole numbers. Unexpected "${t}"`);
    return { kind: 'num', value: Number(t) };
  }

  const tree = parseExpr();
  if (i !== tokens.length) throw new Error(`Unexpected "${tokens[i]}"`);
  return tree;
}

export function evalNode(node: ExprNode): number {
  if (node.kind === 'num') return node.value ?? 0;
  const left = evalNode(node.left!);
  const right = evalNode(node.right!);
  return applyOp(node.op!, left, right);
}

export function flatten(node: ExprNode): { value: number; ops: FlatOp[] } {
  const ops: FlatOp[] = [];
  let next = 1;
  function walk(n: ExprNode): number {
    if (n.kind === 'num') return n.value ?? 0;
    const left = walk(n.left!);
    const right = walk(n.right!);
    const result = applyOp(n.op!, left, right);
    ops.push({
      id: next++,
      op: n.op!,
      left,
      right,
      result,
      text: `${formatNum(left)} ${n.op} ${formatNum(right)} = ${formatNum(result)}`
    });
    return result;
  }
  return { value: walk(node), ops };
}

export function applyOp(op: ExprOp, left: number, right: number): number {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      if (right === 0) throw new Error('Division by zero');
      if (left % right !== 0) throw new Error('Division must come out even on this CPU');
      return left / right;
    case '^':
      if (!Number.isInteger(right) || right < 0 || right > 16) throw new Error('Exponent must be an integer from 0 to 16');
      return left ** right;
  }
}

function tokenize(source: string): string[] {
  const out: string[] = [];
  const s = source.replace(/×/g, '*').replace(/÷/g, '/').trim();
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if ('+-*/^()'.includes(c)) {
      out.push(c);
      i++;
      continue;
    }
    if (/[0-9.]/.test(c)) {
      let j = i + 1;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      out.push(s.slice(i, j));
      i = j;
      continue;
    }
    throw new Error(`Unsupported character "${c}"`);
  }
  if (!out.length) throw new Error('Enter an expression');
  return out;
}

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
}

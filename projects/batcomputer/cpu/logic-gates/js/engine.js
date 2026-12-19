/** Combinational logic engine. Values are 0 or 1. */

export const GATE_INFO = {
  AND: { inputs: 2, expr: 'Y = A · B', blurb: 'The output is high only when both inputs are high.' },
  OR: { inputs: 2, expr: 'Y = A + B', blurb: 'The output is high when at least one input is high.' },
  NOT: { inputs: 1, expr: 'Y = ¬A', blurb: 'The output is the opposite of the input.' },
  NAND: { inputs: 2, expr: 'Y = ¬(A · B)', blurb: 'NAND is an AND followed by a NOT. It is a universal gate.' },
  NOR: { inputs: 2, expr: 'Y = ¬(A + B)', blurb: 'NOR is an OR followed by a NOT. It is also universal.' },
  XOR: { inputs: 2, expr: 'Y = A ⊕ B', blurb: 'The output is high when the inputs are different.' },
  XNOR: { inputs: 2, expr: 'Y = ¬(A ⊕ B)', blurb: 'The output is high when the inputs are the same.' }
};

export function evalGate(type, inputs) {
  const a = inputs[0] ? 1 : 0;
  const b = inputs[1] ? 1 : 0;
  switch (type) {
    case 'AND': return a & b;
    case 'OR': return a | b;
    case 'NOT': return a ? 0 : 1;
    case 'NAND': return a & b ? 0 : 1;
    case 'NOR': return a | b ? 0 : 1;
    case 'XOR': return a ^ b;
    case 'XNOR': return a ^ b ? 0 : 1;
    case 'BUF': return a;
    default: throw new Error(`Unknown gate ${type}`);
  }
}

export function truthTable(type) {
  const info = GATE_INFO[type];
  if (!info) throw new Error(`Unknown gate ${type}`);
  if (info.inputs === 1) {
    return [0, 1].map((a) => ({ A: a, Y: evalGate(type, [a]) }));
  }
  const rows = [];
  for (const a of [0, 1]) {
    for (const b of [0, 1]) rows.push({ A: a, B: b, Y: evalGate(type, [a, b]) });
  }
  return rows;
}

export function halfAdder(a, b) {
  const A = a ? 1 : 0;
  const B = b ? 1 : 0;
  return { sum: evalGate('XOR', [A, B]), carry: evalGate('AND', [A, B]) };
}

export function fullAdder(a, b, cin) {
  const first = halfAdder(a, b);
  const second = halfAdder(first.sum, cin);
  return {
    sum: second.sum,
    carry: evalGate('OR', [first.carry, second.carry]),
    mid: first
  };
}

export function rippleAdd(a, b, width = 4) {
  const bitsA = [];
  const bitsB = [];
  const sums = [];
  const carries = [0];
  let cin = 0;
  for (let i = 0; i < width; i++) {
    const A = (a >> i) & 1;
    const B = (b >> i) & 1;
    const fa = fullAdder(A, B, cin);
    bitsA.push(A);
    bitsB.push(B);
    sums.push(fa.sum);
    cin = fa.carry;
    carries.push(cin);
  }
  let value = 0;
  sums.forEach((bit, i) => { value |= bit << i; });
  return { bitsA, bitsB, sums, carries, value, cout: cin, total: a + b };
}

let nextId = 1;

export function createCircuit() {
  return { nodes: [], wires: [] };
}

export function addNode(circuit, type, x = 0, y = 0, extra = {}) {
  const node = { id: extra.id || `n${nextId++}`, type, x, y, value: extra.value ? 1 : 0, label: extra.label || type };
  circuit.nodes.push(node);
  return node;
}

export function connect(circuit, from, to, input = 0) {
  circuit.wires = circuit.wires.filter((wire) => !(wire.to === to && wire.input === input));
  circuit.wires.push({ from, to, input });
}

export function evaluate(circuit) {
  const byId = Object.fromEntries(circuit.nodes.map((node) => [node.id, node]));
  const incoming = {};
  for (const node of circuit.nodes) incoming[node.id] = [];
  for (const wire of circuit.wires) {
    if (!byId[wire.from] || !byId[wire.to]) continue;
    incoming[wire.to][wire.input] = wire.from;
  }

  const values = {};
  for (const node of circuit.nodes) {
    values[node.id] = node.type === 'IN' ? (node.value ? 1 : 0) : 0;
  }

  for (let pass = 0; pass < circuit.nodes.length + 2; pass++) {
    let changed = false;
    for (const node of circuit.nodes) {
      if (node.type === 'IN') continue;
      const ins = (incoming[node.id] || []).map((id) => values[id] ?? 0);
      let next = 0;
      if (node.type === 'OUT' || node.type === 'BUF') next = ins[0] ? 1 : 0;
      else next = evalGate(node.type, ins);
      if (values[node.id] !== next) {
        values[node.id] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  for (const node of circuit.nodes) node.out = values[node.id];
  return values;
}

export function outputsOf(circuit) {
  evaluate(circuit);
  return circuit.nodes.filter((node) => node.type === 'OUT').map((node) => node.out ? 1 : 0);
}

export function setInputs(circuit, bits) {
  const inputs = circuit.nodes.filter((node) => node.type === 'IN');
  inputs.forEach((node, i) => { node.value = bits[i] ? 1 : 0; });
}

export function matchesTruth(circuit, expected) {
  const inputs = circuit.nodes.filter((node) => node.type === 'IN');
  const n = inputs.length;
  if (n !== expected[0].in.length) return false;
  for (const row of expected) {
    setInputs(circuit, row.in);
    const outs = outputsOf(circuit);
    if (outs.length !== row.out.length) return false;
    if (outs.some((bit, i) => bit !== row.out[i])) return false;
  }
  return true;
}

export function nandAndCircuit() {
  const c = createCircuit();
  addNode(c, 'IN', 0, 0, { id: 'A', label: 'A' });
  addNode(c, 'IN', 0, 1, { id: 'B', label: 'B' });
  addNode(c, 'NAND', 1, 0, { id: 'N1' });
  addNode(c, 'NAND', 2, 0, { id: 'N2' });
  addNode(c, 'OUT', 3, 0, { id: 'Y', label: 'Y' });
  connect(c, 'A', 'N1', 0);
  connect(c, 'B', 'N1', 1);
  connect(c, 'N1', 'N2', 0);
  connect(c, 'N1', 'N2', 1);
  connect(c, 'N2', 'Y', 0);
  return c;
}

export function xorCircuit() {
  const c = createCircuit();
  addNode(c, 'IN', 0, 0, { id: 'A', label: 'A' });
  addNode(c, 'IN', 0, 1, { id: 'B', label: 'B' });
  addNode(c, 'OR', 1, 0, { id: 'OR1' });
  addNode(c, 'NAND', 1, 1, { id: 'NAND1' });
  addNode(c, 'AND', 2, 0, { id: 'AND1' });
  addNode(c, 'OUT', 3, 0, { id: 'Y', label: 'Y' });
  connect(c, 'A', 'OR1', 0);
  connect(c, 'B', 'OR1', 1);
  connect(c, 'A', 'NAND1', 0);
  connect(c, 'B', 'NAND1', 1);
  connect(c, 'OR1', 'AND1', 0);
  connect(c, 'NAND1', 'AND1', 1);
  connect(c, 'AND1', 'Y', 0);
  return c;
}

export function halfAdderCircuit() {
  const c = createCircuit();
  addNode(c, 'IN', 0, 0, { id: 'A', label: 'A' });
  addNode(c, 'IN', 0, 1, { id: 'B', label: 'B' });
  addNode(c, 'XOR', 1, 0, { id: 'SUMG' });
  addNode(c, 'AND', 1, 1, { id: 'CARRYG' });
  addNode(c, 'OUT', 2, 0, { id: 'SUM', label: 'SUM' });
  addNode(c, 'OUT', 2, 1, { id: 'CARRY', label: 'CARRY' });
  connect(c, 'A', 'SUMG', 0);
  connect(c, 'B', 'SUMG', 1);
  connect(c, 'A', 'CARRYG', 0);
  connect(c, 'B', 'CARRYG', 1);
  connect(c, 'SUMG', 'SUM', 0);
  connect(c, 'CARRYG', 'CARRY', 0);
  return c;
}

export function andCircuit() {
  const c = createCircuit();
  addNode(c, 'IN', 0, 0, { id: 'A', label: 'A' });
  addNode(c, 'IN', 0, 1, { id: 'B', label: 'B' });
  addNode(c, 'AND', 1, 0, { id: 'G' });
  addNode(c, 'OUT', 2, 0, { id: 'Y', label: 'Y' });
  connect(c, 'A', 'G', 0);
  connect(c, 'B', 'G', 1);
  connect(c, 'G', 'Y', 0);
  return c;
}

export const CHALLENGES = [
  {
    id: 'nand-and',
    title: 'Build an AND gate using NAND gates',
    hint: 'NAND the inputs, then NAND that result with itself.',
    check(circuit) {
      const gates = circuit.nodes.filter((n) => !['IN', 'OUT'].includes(n.type));
      if (!gates.length || gates.some((g) => g.type !== 'NAND')) return { ok: false, reason: 'Use only NAND gates between the inputs and the output.' };
      const ok = matchesTruth(circuit, [
        { in: [0, 0], out: [0] },
        { in: [0, 1], out: [0] },
        { in: [1, 0], out: [0] },
        { in: [1, 1], out: [1] }
      ]);
      return ok ? { ok: true, reason: 'The circuit matches AND for every input pair.' } : { ok: false, reason: 'The output does not yet match AND.' };
    }
  },
  {
    id: 'xor',
    title: 'Make an XOR output',
    hint: 'XOR is high only when the inputs differ.',
    check(circuit) {
      const ok = matchesTruth(circuit, [
        { in: [0, 0], out: [0] },
        { in: [0, 1], out: [1] },
        { in: [1, 0], out: [1] },
        { in: [1, 1], out: [0] }
      ]);
      return ok ? { ok: true, reason: 'The output is high only when A and B differ.' } : { ok: false, reason: 'The output does not yet match XOR.' };
    }
  },
  {
    id: 'half-adder',
    title: 'Create a half-adder',
    hint: 'SUM is XOR. CARRY is AND. Order the outputs SUM then CARRY.',
    check(circuit) {
      const ok = matchesTruth(circuit, [
        { in: [0, 0], out: [0, 0] },
        { in: [0, 1], out: [1, 0] },
        { in: [1, 0], out: [1, 0] },
        { in: [1, 1], out: [0, 1] }
      ]);
      return ok ? { ok: true, reason: 'SUM and CARRY match binary addition of two bits.' } : { ok: false, reason: 'Need two outputs: SUM then CARRY.' };
    }
  },
  {
    id: 'alu',
    title: 'Add two 4-bit numbers',
    hint: 'Use the 4-bit ripple-carry example, then change the input bits. 5 + 3 should show 8.',
    check(circuit) {
      const inputs = circuit.nodes.filter((n) => n.type === 'IN');
      const outputs = circuit.nodes.filter((n) => n.type === 'OUT');
      if (inputs.length < 8 || outputs.length < 4) {
        return { ok: false, reason: 'Need eight input bits and at least four sum bits.' };
      }
      const cases = [[5, 3, 8], [7, 1, 8], [15, 1, 16], [9, 6, 15]];
      for (const [a, b, sum] of cases) {
        const bits = [];
        for (let i = 0; i < 4; i++) bits.push((a >> i) & 1);
        for (let i = 0; i < 4; i++) bits.push((b >> i) & 1);
        setInputs(circuit, bits);
        const outs = outputsOf(circuit);
        let value = 0;
        for (let i = 0; i < 4; i++) value |= (outs[i] || 0) << i;
        const cout = outs[4] || 0;
        const total = value + (cout << 4);
        if (total !== sum) return { ok: false, reason: `${a} + ${b} produced ${total}, expected ${sum}.` };
      }
      return { ok: true, reason: 'The adder produced the correct 4-bit sums. This is the arithmetic heart of an ALU.' };
    }
  }
];

export function rippleCircuit() {
  const c = createCircuit();
  for (let i = 0; i < 4; i++) addNode(c, 'IN', 0, i, { id: `A${i}`, label: `A${i}` });
  for (let i = 0; i < 4; i++) addNode(c, 'IN', 0, i + 4, { id: `B${i}`, label: `B${i}` });
  let carry = null;
  for (let i = 0; i < 4; i++) {
    addNode(c, 'XOR', 1, i, { id: `X${i}` });
    addNode(c, 'AND', 1, i + 4, { id: `C${i}` });
    connect(c, `A${i}`, `X${i}`, 0);
    connect(c, `B${i}`, `X${i}`, 1);
    connect(c, `A${i}`, `C${i}`, 0);
    connect(c, `B${i}`, `C${i}`, 1);
    if (i === 0) {
      addNode(c, 'OUT', 3, i, { id: `S${i}`, label: `S${i}` });
      connect(c, `X${i}`, `S${i}`, 0);
      carry = `C${i}`;
    } else {
      addNode(c, 'XOR', 2, i, { id: `S${i}G` });
      addNode(c, 'AND', 2, i + 4, { id: `T${i}` });
      addNode(c, 'OR', 3, i + 4, { id: `K${i}` });
      addNode(c, 'OUT', 4, i, { id: `S${i}`, label: `S${i}` });
      connect(c, `X${i}`, `S${i}G`, 0);
      connect(c, carry, `S${i}G`, 1);
      connect(c, `X${i}`, `T${i}`, 0);
      connect(c, carry, `T${i}`, 1);
      connect(c, `C${i}`, `K${i}`, 0);
      connect(c, `T${i}`, `K${i}`, 1);
      connect(c, `S${i}G`, `S${i}`, 0);
      carry = `K${i}`;
    }
  }
  addNode(c, 'OUT', 4, 4, { id: 'COUT', label: 'COUT' });
  connect(c, carry, 'COUT', 0);
  return c;
}

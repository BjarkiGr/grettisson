/**
 * Architecture model smoke test — pure graph invariants.
 * Duplicates the topology builder in plain JS so Node can run without a TS loader.
 * Keep in sync with source/arch/model.ts structurally (counts / connectivity).
 *
 * Run: node test/arch-smoke.mjs
 */

function fail(msg) {
  console.error('FAIL:', msg);
  process.exitCode = 1;
}

function ok(msg) {
  console.log('ok —', msg);
}

// Minimal mirror of CORE_BLOCKS count + interconnect rules from model.ts
const CORE_BLOCKS = 12;
const CORE_COUNT = 4;
const L3 = ['l3-n', 'l3-e', 'l3-s', 'l3-w'];

const nodes = new Map();
const links = [];
const outgoing = new Map();

function addNode(id, extras = {}) {
  nodes.set(id, { id, ...extras });
}

function addLink(id, from, to, bidirectional = false) {
  links.push({ id, from, to, bidirectional });
  const push = (a, b) => {
    const list = outgoing.get(a) ?? [];
    list.push(b);
    outgoing.set(a, list);
  };
  push(from, to);
  if (bidirectional) push(to, from);
}

for (const id of [...L3, 'mem-n', 'mem-s', 'io-w', 'io-e', 'fabric']) {
  addNode(id);
}

for (let i = 0; i < CORE_COUNT; i++) {
  const core = `core-${i}`;
  addNode(core);
  const keys = ['l1i', 'frontend', 'decode', 'rename', 'scheduler', 'rob', 'alu', 'agu', 'fpu', 'l1d', 'tlb', 'branch'];
  if (keys.length !== CORE_BLOCKS) fail('CORE_BLOCKS mismatch');
  for (const k of keys) addNode(`${core}-${k}`);

  addLink(`${core}-fetch`, `${core}-l1i`, `${core}-frontend`);
  addLink(`${core}-fe-dec`, `${core}-frontend`, `${core}-decode`);
  addLink(`${core}-dec-ren`, `${core}-decode`, `${core}-rename`);
  addLink(`${core}-ren-sch`, `${core}-rename`, `${core}-scheduler`);
  addLink(`${core}-sch-rob`, `${core}-scheduler`, `${core}-rob`);
  addLink(`${core}-sch-alu`, `${core}-scheduler`, `${core}-alu`);
  addLink(`${core}-alu-rob`, `${core}-alu`, `${core}-rob`);
  addLink(`${core}-coh`, core, 'fabric', true);

  const l3s = [i === 0 || i === 1 ? 'l3-n' : 'l3-s', i === 0 || i === 2 ? 'l3-w' : 'l3-e'];
  for (const l3 of l3s) addLink(`${core}-${l3}`, `${core}-l1d`, l3, true);
}

for (let i = 0; i < L3.length; i++) {
  addLink(`ring-${i}`, L3[i], L3[(i + 1) % L3.length], true);
  addLink(`fab-${L3[i]}`, 'fabric', L3[i], true);
}
addLink('mem-n-l3', 'l3-n', 'mem-n', true);
addLink('mem-s-l3', 'l3-s', 'mem-s', true);

function shortest(from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]);
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    for (const n of outgoing.get(cur) ?? []) {
      if (prev.has(n)) continue;
      prev.set(n, cur);
      if (n === to) {
        const path = [to];
        for (let p = cur; p; p = prev.get(p)) path.push(p);
        return path.reverse();
      }
      q.push(n);
    }
  }
  return null;
}

if (nodes.size < 40) fail(`expected ≥40 nodes, got ${nodes.size}`);
else ok(`${nodes.size} nodes`);

if (links.length < 40) fail(`expected ≥40 links, got ${links.length}`);
else ok(`${links.length} links`);

for (let i = 0; i < CORE_COUNT; i++) {
  const path = shortest(`core-${i}-l1i`, `core-${i}-rob`);
  if (!path || path.length < 4) fail(`core-${i} L1I→ROB path`);
  else ok(`core-${i} L1I→ROB hops=${path.length - 1}`);
}

const cross = shortest('core-0-l1d', 'mem-n');
if (!cross || cross.length < 3) fail('core-0 L1D → mem-n');
else ok(`core-0 L1D → mem-n hops=${cross.length - 1}`);

if ((outgoing.get('fabric') ?? []).length < 4) fail('fabric connectivity');
else ok(`fabric degree=${outgoing.get('fabric').length}`);

if (!process.exitCode) console.log('arch-smoke: all checks passed');

/**
 * Architecture model smoke test — pure graph invariants for 4 / 8 / 16 / 32.
 * Mirrors source/arch/model.ts + source/cpu/layout.ts structurally.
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

const CORE_BLOCKS = 12;
const L3 = ['l3-n', 'l3-e', 'l3-s', 'l3-w'];
const DETAIL_THRESHOLD = 1.8;

function gridSide(coreCount) {
  return Math.ceil(Math.sqrt(coreCount));
}

/** Keep in sync with source/cpu/layout.ts dieMetrics. */
function dieMetrics(coreCount) {
  const cols = gridSide(coreCount);
  const rows = Math.ceil(coreCount / cols);
  const coreSize =
    coreCount <= 4 ? 3.55 :
    coreCount <= 8 ? 2.85 :
    coreCount <= 16 ? 2.45 :
    1.35;
  return { cols, rows, coreSize, detail: coreSize >= DETAIL_THRESHOLD };
}

function buildGraph(coreCount) {
  const metrics = dieMetrics(coreCount);
  const nodes = new Map();
  const links = [];
  const outgoing = new Map();

  function addNode(id) {
    nodes.set(id, { id });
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

  const keys = ['l1i', 'frontend', 'decode', 'rename', 'scheduler', 'rob', 'alu', 'agu', 'fpu', 'l1d', 'tlb', 'branch'];
  if (keys.length !== CORE_BLOCKS) fail('CORE_BLOCKS mismatch');

  for (let i = 0; i < coreCount; i++) {
    const core = `core-${i}`;
    addNode(core);
    if (metrics.detail) {
      for (const k of keys) addNode(`${core}-${k}`);
      addLink(`${core}-fetch`, `${core}-l1i`, `${core}-frontend`);
      addLink(`${core}-fe-dec`, `${core}-frontend`, `${core}-decode`);
      addLink(`${core}-dec-ren`, `${core}-decode`, `${core}-rename`);
      addLink(`${core}-ren-sch`, `${core}-rename`, `${core}-scheduler`);
      addLink(`${core}-sch-rob`, `${core}-scheduler`, `${core}-rob`);
      addLink(`${core}-sch-alu`, `${core}-scheduler`, `${core}-alu`);
      addLink(`${core}-alu-rob`, `${core}-alu`, `${core}-rob`);
    }
    addLink(`${core}-coh`, core, 'fabric', true);

    const col = i % metrics.cols;
    const row = Math.floor(i / metrics.cols);
    const l3s = [row < metrics.rows / 2 ? 'l3-n' : 'l3-s', col < metrics.cols / 2 ? 'l3-w' : 'l3-e'];
    for (const l3 of l3s) {
      const from = metrics.detail ? `${core}-l1d` : core;
      addLink(`${core}-${l3}`, from, l3, true);
    }
  }

  for (let i = 0; i < L3.length; i++) {
    addLink(`ring-${i}`, L3[i], L3[(i + 1) % L3.length], true);
    addLink(`fab-${L3[i]}`, 'fabric', L3[i], true);
  }
  addLink('mem-n-l3', 'l3-n', 'mem-n', true);
  addLink('mem-s-l3', 'l3-s', 'mem-s', true);

  return { nodes, links, outgoing, metrics };
}

function shortest(outgoing, from, to) {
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

for (const coreCount of [4, 8, 16, 32]) {
  const { nodes, links, outgoing, metrics } = buildGraph(coreCount);
  const minNodes = metrics.detail ? coreCount * (1 + CORE_BLOCKS) + 9 : coreCount + 9;
  if (nodes.size < minNodes) fail(`${coreCount}-core expected ≥${minNodes} nodes, got ${nodes.size}`);
  else ok(`${coreCount}-core ${nodes.size} nodes (detail=${metrics.detail})`);

  if (links.length < coreCount + 10) fail(`${coreCount}-core expected ≥${coreCount + 10} links, got ${links.length}`);
  else ok(`${coreCount}-core ${links.length} links`);

  if (metrics.detail) {
    const path = shortest(outgoing, 'core-0-l1i', 'core-0-rob');
    if (!path || path.length < 4) fail(`${coreCount}-core L1I→ROB path`);
    else ok(`${coreCount}-core L1I→ROB hops=${path.length - 1}`);
  } else {
    const path = shortest(outgoing, 'core-0', 'fabric');
    if (!path || path.length < 2) fail(`${coreCount}-core core→fabric`);
    else ok(`${coreCount}-core core→fabric hops=${path.length - 1}`);
  }

  if ((outgoing.get('fabric') ?? []).length < 4) fail(`${coreCount}-core fabric connectivity`);
  else ok(`${coreCount}-core fabric degree=${outgoing.get('fabric').length}`);
}

// Floorplan default is 16 cores with per-core detail
{
  const m = dieMetrics(16);
  if (!m.detail || m.cols !== 4) fail('16-core floorplan should be 4×4 with detail');
  else ok('16-core floorplan 4×4 detail');
}

if (!process.exitCode) console.log('arch-smoke: all checks passed');

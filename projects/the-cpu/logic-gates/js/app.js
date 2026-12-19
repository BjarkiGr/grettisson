import { mountChrome } from '../../shared/js/chrome.js';
import { createBus, EVENTS } from '../../shared/js/bus.js';
import { markLab } from '../../shared/js/progress.js';
import {
  GATE_INFO, evalGate, truthTable, halfAdder, rippleAdd,
  createCircuit, addNode, connect, evaluate, andCircuit, xorCircuit,
  halfAdderCircuit, rippleCircuit, CHALLENGES
} from './engine.js';

mountChrome('logic-gates');
const bus = createBus();

const state = {
  gate: 'AND',
  a: 0,
  b: 0,
  circuit: andCircuit(),
  placing: 'AND',
  pending: null,
  challenge: CHALLENGES[0]
};

const picks = document.getElementById('gate-picks');
picks.innerHTML = Object.keys(GATE_INFO).map((name) => `<button type="button" class="gate-pick" data-gate="${name}">${name}</button>`).join('');
picks.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-gate]');
  if (!btn) return;
  state.gate = btn.dataset.gate;
  drawGate();
});

document.getElementById('in-a').addEventListener('click', () => { state.a ^= 1; drawGate(); });
document.getElementById('in-b').addEventListener('click', () => { state.b ^= 1; drawGate(); });

function drawGate() {
  const info = GATE_INFO[state.gate];
  const y = evalGate(state.gate, [state.a, state.b]);
  bus.emit(EVENTS.SIGNAL_CHANGED, { gate: state.gate, a: state.a, b: state.b, y });
  document.querySelectorAll('.gate-pick').forEach((btn) => btn.classList.toggle('on', btn.dataset.gate === state.gate));
  document.getElementById('in-a').textContent = `A = ${state.a}`;
  document.getElementById('in-a').classList.toggle('high', !!state.a);
  document.getElementById('in-b').hidden = info.inputs === 1;
  document.getElementById('in-b').textContent = `B = ${state.b}`;
  document.getElementById('in-b').classList.toggle('high', !!state.b);
  document.getElementById('gate-out').textContent = String(y);
  document.getElementById('gate-name').textContent = state.gate;
  document.getElementById('gate-blurb').textContent = info.blurb;
  document.getElementById('gate-expr').textContent = info.expr;
  const rows = truthTable(state.gate);
  const head = info.inputs === 1 ? '<tr><th>A</th><th>Y</th></tr>' : '<tr><th>A</th><th>B</th><th>Y</th></tr>';
  document.getElementById('truth').innerHTML = head + rows.map((row) => {
    const active = info.inputs === 1 ? row.A === state.a : row.A === state.a && row.B === state.b;
    const cells = info.inputs === 1
      ? `<td class="${row.A ? 'on' : ''}">${row.A}</td><td class="${row.Y ? 'on' : ''}">${row.Y}</td>`
      : `<td class="${row.A ? 'on' : ''}">${row.A}</td><td class="${row.B ? 'on' : ''}">${row.B}</td><td class="${row.Y ? 'on' : ''}">${row.Y}</td>`;
    return `<tr${active ? ' style="background:#182028"' : ''}>${cells}</tr>`;
  }).join('');

  const aColor = state.a ? '#7ad7f0' : '#5b6470';
  const bColor = state.b ? '#7ad7f0' : '#5b6470';
  const yColor = y ? '#7ad7f0' : '#5b6470';
  document.getElementById('gate-svg').innerHTML = `
    <text x="36" y="78" fill="#9aa3af">A</text>
    <circle cx="70" cy="72" r="8" fill="${aColor}"></circle>
    <path d="M78 72 H210" stroke="${aColor}" stroke-width="4" fill="none"></path>
    ${info.inputs === 2 ? `<text x="36" y="198" fill="#9aa3af">B</text>
    <circle cx="70" cy="192" r="8" fill="${bColor}"></circle>
    <path d="M78 192 H210" stroke="${bColor}" stroke-width="4" fill="none"></path>` : ''}
    <rect x="210" y="70" width="180" height="140" rx="18" fill="#171b22" stroke="#ffb020"></rect>
    <text x="300" y="148" text-anchor="middle" fill="#f5f5f7" font-size="28">${state.gate}</text>
    <path d="M390 140 H520" stroke="${yColor}" stroke-width="4" fill="none"></path>
    <circle cx="536" cy="140" r="10" fill="${yColor}"></circle>
    <text x="556" y="146" fill="#9aa3af">Y = ${y}</text>
  `;
}

const placePicks = document.getElementById('place-picks');
placePicks.innerHTML = ['IN', 'OUT', ...Object.keys(GATE_INFO)].map((name) => `<button type="button" class="place-pick" data-place="${name}">${name}</button>`).join('');
placePicks.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-place]');
  if (!btn) return;
  state.placing = btn.dataset.place;
  document.querySelectorAll('.place-pick').forEach((el) => el.classList.toggle('on', el === btn));
});

document.querySelectorAll('[data-example]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.example;
    state.circuit = kind === 'xor' ? xorCircuit() : kind === 'half' ? halfAdderCircuit() : kind === 'ripple' ? rippleCircuit() : andCircuit();
    layout(state.circuit);
    drawCircuit();
  });
});
document.getElementById('clear-circuit').addEventListener('click', () => {
  state.circuit = createCircuit();
  addNode(state.circuit, 'IN', 40, 80, { label: 'A' });
  addNode(state.circuit, 'IN', 40, 180, { label: 'B' });
  addNode(state.circuit, 'OUT', 780, 130, { label: 'Y' });
  drawCircuit();
});

function layout(circuit) {
  const cols = {};
  circuit.nodes.forEach((node) => {
    const col = node.type === 'IN' ? 0 : node.type === 'OUT' ? 4 : 2;
    cols[col] = cols[col] || 0;
    node.x = 50 + col * 180;
    node.y = 50 + cols[col] * 46;
    cols[col] += 1;
  });
}

const svg = document.getElementById('circuit-svg');
svg.addEventListener('click', (event) => {
  const pin = event.target.closest('[data-pin]');
  if (pin) {
    const [id, kind, index] = pin.dataset.pin.split(':');
    if (kind === 'out') state.pending = id;
    else if (state.pending) {
      connect(state.circuit, state.pending, id, Number(index));
      state.pending = null;
      bus.emit(EVENTS.DATA_TRANSFERRED, { from: state.pending, to: id });
    }
    drawCircuit();
    return;
  }
  const nodeEl = event.target.closest('[data-node]');
  if (nodeEl) {
    const node = state.circuit.nodes.find((item) => item.id === nodeEl.dataset.node);
    if (node?.type === 'IN') {
      node.value ^= 1;
      drawCircuit();
    }
    return;
  }
  const rect = svg.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 900;
  const y = ((event.clientY - rect.top) / rect.height) * 420;
  addNode(state.circuit, state.placing, x, y, { label: state.placing });
  drawCircuit();
});

function drawCircuit() {
  const values = evaluate(state.circuit);
  const wires = state.circuit.wires.map((wire) => {
    const from = state.circuit.nodes.find((n) => n.id === wire.from);
    const to = state.circuit.nodes.find((n) => n.id === wire.to);
    if (!from || !to) return '';
    const high = values[from.id] ? 'high' : 'low';
    return `<path class="wire ${high}" d="M${from.x + 54} ${from.y} C${from.x + 110} ${from.y}, ${to.x - 40} ${to.y + wire.input * 12}, ${to.x} ${to.y + wire.input * 12}"></path>`;
  }).join('');
  const nodes = state.circuit.nodes.map((node) => {
    const high = values[node.id] ? '#7ad7f0' : '#5b6470';
    return `<g data-node="${node.id}" transform="translate(${node.x} ${node.y})">
      <rect x="0" y="-18" width="54" height="36" rx="8" fill="#171b22" stroke="${high}"></rect>
      <text class="node-label" x="27" y="4" text-anchor="middle">${node.label}</text>
      <circle class="pin" data-pin="${node.id}:out:0" cx="54" cy="0" r="5"></circle>
      ${node.type === 'IN' ? '' : `<circle class="pin" data-pin="${node.id}:in:0" cx="0" cy="-8" r="5"></circle>`}
      ${['NOT', 'OUT', 'BUF', 'IN'].includes(node.type) ? '' : `<circle class="pin" data-pin="${node.id}:in:1" cx="0" cy="8" r="5"></circle>`}
    </g>`;
  }).join('');
  svg.innerHTML = wires + nodes;

  const readout = document.getElementById('adder-readout');
  if (state.circuit.nodes.some((n) => n.id === 'S0')) {
    const bits = (prefix) => [0, 1, 2, 3].map((i) => state.circuit.nodes.find((n) => n.id === `${prefix}${i}`)?.value || 0);
    const aBits = bits('A');
    const bBits = bits('B');
    const a = aBits.reduce((n, bit, i) => n | (bit << i), 0);
    const b = bBits.reduce((n, bit, i) => n | (bit << i), 0);
    const ripple = rippleAdd(a, b, 4);
    readout.textContent = `A=${a} (${aBits.slice().reverse().join('')})  B=${b} (${bBits.slice().reverse().join('')})  sums=${ripple.sums.slice().reverse().join('')}  carries=${ripple.carries.join('')}  result=${ripple.total}. Half-adder example: 1+1 → sum ${halfAdder(1, 1).sum}, carry ${halfAdder(1, 1).carry}.`;
  } else {
    readout.textContent = 'Click an input to toggle it. Click a right-hand pin, then a left-hand pin, to connect a wire.';
  }
}

const challengePicks = document.getElementById('challenge-picks');
challengePicks.innerHTML = CHALLENGES.map((item) => `<button type="button" class="challenge-pick" data-challenge="${item.id}">${item.title}</button>`).join('');
challengePicks.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-challenge]');
  if (!btn) return;
  state.challenge = CHALLENGES.find((item) => item.id === btn.dataset.challenge);
  document.getElementById('challenge-hint').textContent = state.challenge.hint;
  document.querySelectorAll('.challenge-pick').forEach((el) => el.classList.toggle('on', el === btn));
});
document.getElementById('check-challenge').addEventListener('click', () => {
  const result = state.challenge.check(state.circuit);
  const box = document.getElementById('challenge-feedback');
  box.textContent = result.reason;
  box.className = `feedback ${result.ok ? 'ok' : 'bad'}`;
  if (result.ok) markLab('logic-gates', { challenge: state.challenge.id });
});

layout(state.circuit);
document.getElementById('challenge-hint').textContent = state.challenge.hint;
drawGate();
drawCircuit();

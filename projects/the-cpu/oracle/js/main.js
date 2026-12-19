import { applyGate, classicalSearch, createState, grover, ket, probabilities } from './quantum.js';
import { NET, TENSOR_A, TENSOR_B, forward, multiply, transfer } from './engines.js';

const ZONES = {
  classical: {
    title: 'Classical compute cluster',
    what: 'General-purpose cores prepare data, run ordinary arithmetic, and collect results from the other zones.',
    why: 'Most programs still need ordinary control flow, memory addresses, and exact integer arithmetic.',
    calc: 'Additions, branches, scheduling, and the final combination of partial results.',
    talk: 'It hands work to a specialist zone, then reads the result back through the interconnect and memory.',
    interesting: 'This is the familiar CPU idea, kept here as the coordinator of a mixed machine.',
    limits: 'A classical core is the wrong tool for a huge matrix or a quantum state. Those jobs belong elsewhere when the hardware exists.',
    deep: 'In this model each classical step is an ordinary JavaScript calculation. The zone lights only when the selected workload actually uses it.'
  },
  qpu: {
    title: 'Quantum processing unit',
    what: 'A small simulated quantum processor with 2 to 4 qubits, gates, and a measurement step.',
    why: 'Some search and sampling problems can be written as quantum circuits whose amplitudes interfere.',
    calc: 'Unitary gates update a state vector. Measurement returns one classical outcome.',
    talk: 'The classical cluster sends a circuit. The QPU returns a measured bit string.',
    interesting: 'Superposition and entanglement are visible as amplitudes and correlated measurements.',
    limits: 'This is not a real quantum computer. Noise, error correction, and scaling are omitted. Quantum hardware is not useful for every stage of a workload.',
    deep: 'The state is a vector of 2^n complex amplitudes. Probabilities are the squared magnitudes. A gate is a matrix action, implemented directly on the amplitudes.'
  },
  ai: {
    title: 'AI tensor engine',
    what: 'A matrix unit that multiplies tiles and accumulates partial sums.',
    why: 'Machine-learning layers are mostly repeated multiply-accumulate operations.',
    calc: 'Dot products for each output cell, shown one multiply at a time.',
    talk: 'Input tiles arrive from memory. Finished cells return through the interconnect.',
    interesting: 'The same arithmetic appears in graphics, science, and neural networks.',
    limits: 'This engine does not run a trained model from the internet. The matrices are small and defined on the page.',
    deep: 'Each output cell is sum over k of A[i,k] * B[k,j]. The operation count is rows × columns × inner dimension.'
  },
  neuro: {
    title: 'Neuromorphic network',
    what: 'A small network of artificial neurons. Signals travel along weighted connections.',
    why: 'Brain-inspired machines compute by passing spikes or activations, rather than by fetching one instruction at a time.',
    calc: 'Each neuron sums weighted inputs, adds a bias, and keeps the value if it is positive.',
    talk: 'Inputs enter the first layer. Activations become the inputs of the next layer.',
    interesting: 'The calculation is local to each neuron, which is a different picture from a clocked CPU.',
    limits: 'This is a tiny feed-forward model, not biological tissue and not a spiking chip.',
    deep: 'Activation is max(0, bias + sum of weight × input). Changing a slider recomputes every layer from the inputs.'
  },
  photonic: {
    title: 'Photonic interconnect',
    what: 'Optical channels carry data between zones as light pulses.',
    why: 'Moving large tiles electrically costs energy and can become the bottleneck.',
    calc: 'A transfer has a payload size and a simulated travel time.',
    talk: 'The sender places a payload on a channel. The receiver accepts it when the pulse arrives.',
    interesting: 'Light can carry many wavelengths at once, which is attractive for wide data movement.',
    limits: 'Lasers, detectors, and packaging are hard. The timing comparison on this page is illustrative, not a benchmark.',
    deep: 'The model uses time = setup + bytes / rate, with a higher rate and a higher setup cost for the optical path.'
  },
  memory: {
    title: 'High-bandwidth memory',
    what: 'Shared memory holds inputs, partial results, and measured outputs.',
    why: 'Specialist zones still need a place to read and write data.',
    calc: 'Loads and stores. The telemetry counts bytes actually moved by the current workload.',
    talk: 'Every zone reads from this memory and writes its result back.',
    interesting: 'A future package may stack memory beside the compute tiles to shorten that path.',
    limits: 'Bandwidth, heat, and coherence remain engineering problems. The numbers here are simulated.',
    deep: 'Memory usage rises when a workload stages matrices, circuits, or neuron activations, and falls when the run is reset.'
  }
};

const WORKLOADS = {
  traditional: { name: 'Traditional calculation', zones: ['classical', 'memory'], blurb: '25 + 17 runs on the classical cluster.' },
  ai: { name: 'AI inference', zones: ['classical', 'photonic', 'memory', 'ai'], blurb: 'The classical cores stage a matrix, the optical link moves it, and the tensor engine multiplies it.' },
  quantum: { name: 'Quantum search', zones: ['classical', 'photonic', 'qpu', 'memory'], blurb: 'A small search is sent to the simulated QPU. This does not claim a speedup for every search.' },
  neural: { name: 'Neural signal processing', zones: ['neuro', 'memory'], blurb: 'An input pattern propagates through the neuromorphic network.' },
  hybrid: { name: 'Hybrid workload', zones: ['classical', 'memory', 'photonic', 'ai', 'qpu', 'classical'], blurb: 'Several zones cooperate. Quantum search is one stage, not the whole job.' }
};

const canvas = document.getElementById('die');
const ctx = canvas.getContext('2d');
const panel = document.getElementById('zone-panel');
let qubits = 2;
let state = createState(qubits);
let circuit = [];
let lastMeasure = null;
let selected = 'classical';
let workload = 'traditional';
let running = false;
let stepIndex = 0;
let timer = 0;
let speed = 700;
let log = [];
let telemetry = emptyTelemetry();
let pulse = 0;
let deep = false;
let marked = 2;
let neuroIn = [0.4, 0.8, 0.2];

function emptyTelemetry() {
  return { classical: 0, ai: 0, quantum: 'idle', qubits: 0, neuro: 0, photonic: 0, memory: 0, active: 0, done: 0, probs: '' };
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  draw();
}

function zones() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  return {
    memory: { x: w * 0.08, y: h * 0.08, w: w * 0.84, h: h * 0.12 },
    classical: { x: w * 0.08, y: h * 0.28, w: w * 0.28, h: h * 0.58 },
    photonic: { x: w * 0.40, y: h * 0.28, w: w * 0.16, h: h * 0.58 },
    ai: { x: w * 0.60, y: h * 0.28, w: w * 0.32, h: h * 0.26 },
    qpu: { x: w * 0.60, y: h * 0.58, w: w * 0.18, h: h * 0.28 },
    neuro: { x: w * 0.80, y: h * 0.58, w: w * 0.12, h: h * 0.28 }
  };
}

function activeZones() {
  const spec = WORKLOADS[workload];
  if (!running && stepIndex === 0) return [];
  return spec.zones.slice(0, Math.max(1, stepIndex));
}

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const dpr = canvas.width / Math.max(1, w);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#12141a';
  ctx.fillRect(0, 0, w, h);
  const boxes = zones();
  const live = new Set(activeZones());
  for (const [id, box] of Object.entries(boxes)) {
    ctx.fillStyle = id === selected ? '#2a3140' : '#1b2029';
    ctx.strokeStyle = live.has(id) ? '#7fd0e6' : '#3c4658';
    ctx.lineWidth = live.has(id) ? 2 : 1;
    round(box);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7edf5';
    ctx.font = '600 14px "IBM Plex Sans", sans-serif';
    const short = { memory: 'Memory', classical: 'Classical cores', photonic: 'Photonic link', ai: 'AI tensor engine', qpu: 'QPU', neuro: 'Neuromorphic' };
    ctx.font = '600 13px "IBM Plex Sans", sans-serif';
    ctx.fillText(short[id], box.x + 12, box.y + 24);
  }
  drawCores(boxes.classical, live.has('classical'));
  drawQubits(boxes.qpu);
  drawTensor(boxes.ai, live.has('ai'));
  drawNeuro(boxes.neuro);
  drawPhotonic(boxes.photonic, live.has('photonic'));
  ctx.fillStyle = '#9aabbd';
  ctx.font = '12px "IBM Plex Sans", sans-serif';
  ctx.fillText(`memory staged ${telemetry.memory} bytes · simulated`, boxes.memory.x + 12, boxes.memory.y + 48);
}

function drawCores(box, live) {
  for (let i = 0; i < 8; i++) {
    const x = box.x + 16 + (i % 4) * 42;
    const y = box.y + 48 + Math.floor(i / 4) * 42;
    ctx.fillStyle = live && i < 4 ? '#d7b56d' : '#2c3442';
    ctx.fillRect(x, y, 32, 32);
  }
}

function drawQubits(box) {
  const probs = probabilities(state);
  for (let q = 0; q < state.qubits; q++) {
    const x = box.x + 28 + q * 28;
    const y = box.y + 70;
    ctx.beginPath();
    ctx.fillStyle = `rgba(168, 140, 255, ${0.35 + probs[1 << q] * 0.6})`;
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTensor(box, live) {
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = live ? '#6ec6d9' : '#2c3442';
    ctx.fillRect(box.x + 16 + i * 28, box.y + 56, 20, 36);
  }
}

function drawNeuro(box) {
  const layers = forward(neuroIn, NET);
  layers.forEach((layer, li) => {
    layer.forEach((value, ni) => {
      ctx.beginPath();
      ctx.fillStyle = `rgba(125, 206, 160, ${0.25 + Math.min(1, Math.abs(value)) * 0.7})`;
      ctx.arc(box.x + 22 + li * 28, box.y + 58 + ni * 28, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

function drawPhotonic(box, live) {
  ctx.strokeStyle = live ? '#8be0ff' : '#345066';
  ctx.beginPath();
  ctx.moveTo(box.x + box.w / 2, box.y + 40);
  ctx.lineTo(box.x + box.w / 2, box.y + box.h - 20);
  ctx.stroke();
  if (live) {
    const y = box.y + 40 + ((pulse % 40) / 40) * (box.h - 70);
    ctx.fillStyle = '#e7fbff';
    ctx.beginPath();
    ctx.arc(box.x + box.w / 2, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function round(box) {
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
}

function showZone(id) {
  selected = id;
  const z = ZONES[id];
  panel.innerHTML = `<h2>${z.title}</h2>
    <p>${z.what}</p>
    <p><strong>Why it exists.</strong> ${z.why}</p>
    <p><strong>Calculations.</strong> ${z.calc}</p>
    <p><strong>Communication.</strong> ${z.talk}</p>
    <p><strong>What is interesting.</strong> ${z.interesting}</p>
    <p><strong>Limits.</strong> ${z.limits}</p>
    <p class="deep">${deep ? z.deep : ''}</p>`;
  draw();
}

function renderCircuit() {
  const probs = probabilities(state);
  document.getElementById('q-state').textContent = 'Amplitudes: ' + Array.from(state.re, (re, i) => {
    const mag = Math.hypot(re, state.im[i]);
    return mag < 1e-6 ? '' : `${re.toFixed(3)}${state.im[i] < 0 ? '' : '+'}${state.im[i].toFixed(3)}i ${ket(i, state.qubits)}`;
  }).filter(Boolean).join('  ');
  document.getElementById('q-probs').textContent = probs.map((p, i) => `${ket(i, state.qubits)} ${(p * 100).toFixed(1)}%`).join(' · ');
  document.getElementById('q-measure').textContent = lastMeasure == null ? 'No measurement yet.' : `Measured ${lastMeasure} (${lastMeasure.toString(2).padStart(state.qubits, '0')}).`;
  document.getElementById('circuit').textContent = circuit.map((g) => g.type === 'CNOT' ? `CNOT ${g.control}->${g.target}` : `${g.type}${g.qubit ?? ''}`).join('  ') || 'Empty circuit. Start is |0…0⟩.';
}

function addGate(type) {
  const qubit = Math.min(state.qubits - 1, Number(document.getElementById('q-qubit').value));
  let target = Math.min(state.qubits - 1, Number(document.getElementById('q-target').value));
  if (type === 'CNOT' && target === qubit) target = (qubit + 1) % state.qubits;
  if (type === 'CNOT' && state.qubits < 2) return;
  const gate = type === 'CNOT' ? { type, control: qubit, target } : { type, qubit };
  circuit.push(gate);
  const measured = applyGate(state, gate);
  if (measured != null) lastMeasure = measured;
  telemetry.quantum = type === 'M' ? 'measured' : 'circuit updated';
  telemetry.qubits = state.qubits;
  telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
  renderCircuit();
  paintTelemetry();
  draw();
}

function resetQuantum() {
  state = createState(qubits);
  circuit = [];
  lastMeasure = null;
  renderCircuit();
}

function runExample(name) {
  resetQuantum();
  if (name === 'super') {
    qubits = 1;
    resetQuantum();
    document.getElementById('q-count').value = '1';
    addGate('H');
    logLine('Hadamard on |0⟩ gives equal chances of 0 and 1. Measurement returns one of them.');
  } else if (name === 'bell') {
    qubits = 2;
    resetQuantum();
    document.getElementById('q-count').value = '2';
    circuit.push({ type: 'H', qubit: 0 });
    applyGate(state, { type: 'H', qubit: 0 });
    circuit.push({ type: 'CNOT', control: 0, target: 1 });
    applyGate(state, { type: 'CNOT', control: 0, target: 1 });
    renderCircuit();
    logLine('The Bell state correlates the two qubits. Measuring one tells you the other.');
  } else {
    qubits = 2;
    document.getElementById('q-count').value = '2';
    const result = grover(2, marked);
    state = result.state;
    circuit = [{ type: 'H', qubit: 0 }, { type: 'H', qubit: 1 }];
    lastMeasure = null;
    renderCircuit();
    const classical = classicalSearch(4, marked);
    logLine(`Grover raised the marked answer ${marked}. Peak probability ${(Math.max(...probabilities(state)) * 100).toFixed(1)}%. Classical search checked ${classical.length} entries.`);
  }
  draw();
}

function stagesFor(id) {
  if (id === 'traditional') {
    return [() => {
      telemetry.classical = 1;
      telemetry.memory = 8;
      telemetry.done += 1;
      return `Classical result: ${25 + 17}.`;
    }];
  }
  if (id === 'ai') {
    const mac = multiply(TENSOR_A, TENSOR_B);
    return [
      () => { telemetry.classical = 1; telemetry.memory = 32; return 'Classical cores staged the matrices.'; },
      () => { telemetry.photonic += 1; return `Photonic link moved 32 bytes in ${transfer(32, true).time.toFixed(2)} model ticks.`; },
      () => { telemetry.ai = 1; telemetry.done += mac.macs; return `Tensor result ${mac.out.map((r) => r.join(' ')).join(' | ')} after ${mac.macs} multiply-accumulates.`; }
    ];
  }
  if (id === 'quantum') {
    return [
      () => { telemetry.classical = 1; return 'Classical cores named the marked answer.'; },
      () => { telemetry.photonic += 1; return 'The circuit request crossed the photonic link.'; },
      () => {
        const result = grover(2, marked);
        state = result.state;
        qubits = 2;
        telemetry.quantum = 'search complete';
        telemetry.qubits = 2;
        telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
        const outcome = probabilities(state).indexOf(Math.max(...probabilities(state)));
        telemetry.done += 1;
        renderCircuit();
        return `QPU probabilities peak at ${outcome}. Classical search would inspect up to ${classicalSearch(4, marked).length} entries. Educational only.`;
      }
    ];
  }
  if (id === 'neural') {
    return [() => {
      const layers = forward(neuroIn, NET);
      telemetry.neuro = layers.flat().length;
      telemetry.memory = 24;
      telemetry.done += 1;
      return `Network output ${layers.at(-1)[0].toFixed(3)}.`;
    }];
  }
  const mac = multiply(TENSOR_A, TENSOR_B);
  return [
    () => { telemetry.classical = 1; telemetry.memory = 40; return 'Classical cores prepared the hybrid inputs.'; },
    () => { telemetry.photonic += 1; return 'Photonic interconnect carried the matrix tile.'; },
    () => { telemetry.ai = 1; return `AI engine produced ${mac.out[0][0]} in the first output cell.`; },
    () => {
      const result = grover(2, marked);
      state = result.state;
      telemetry.quantum = 'hybrid search';
      telemetry.qubits = 2;
      telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
      renderCircuit();
      return 'QPU ran the small search stage only.';
    },
    () => {
      telemetry.classical = 1;
      telemetry.done += 1;
      return `Classical cores combined tensor cell ${mac.out.flat().join(', ')} with search peak ${probabilities(state).indexOf(Math.max(...probabilities(state)))}.`;
    }
  ];
}

let stages = stagesFor(workload);

function logLine(text) {
  log.push(text);
  document.getElementById('timeline').textContent = log.slice(-8).join('\n');
}

function advance() {
  if (stepIndex >= stages.length) {
    running = false;
    telemetry.active = 0;
    clearInterval(timer);
    document.getElementById('status').textContent = 'Complete';
    paintTelemetry();
    draw();
    return;
  }
  const text = stages[stepIndex]();
  stepIndex += 1;
  telemetry.active = running ? 1 : 0;
  logLine(text);
  document.getElementById('status').textContent = WORKLOADS[workload].name;
  paintTelemetry();
  draw();
}

function start() {
  if (stepIndex >= stages.length) resetRun();
  running = true;
  clearInterval(timer);
  timer = setInterval(() => {
    pulse += 1;
    advance();
    if (!running) clearInterval(timer);
  }, speed);
}

function resetRun() {
  running = false;
  clearInterval(timer);
  stepIndex = 0;
  stages = stagesFor(workload);
  telemetry = emptyTelemetry();
  log = [];
  document.getElementById('timeline').textContent = WORKLOADS[workload].blurb;
  document.getElementById('status').textContent = 'Idle';
  paintTelemetry();
  draw();
}

function paintTelemetry() {
  document.getElementById('telemetry').textContent = [
    `classical ${telemetry.classical}`,
    `AI ${telemetry.ai}`,
    `quantum ${telemetry.quantum}`,
    `qubits ${telemetry.qubits}`,
    `probs ${telemetry.probs || '—'}`,
    `neuro ${telemetry.neuro}`,
    `photonic transfers ${telemetry.photonic}`,
    `memory ${telemetry.memory} B`,
    `active ${telemetry.active}`,
    `done ${telemetry.done}`
  ].join(' · ') + ' · simulated values, not hardware readings';
}

canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  for (const [id, box] of Object.entries(zones())) {
    if (x >= box.x && y >= box.y && x <= box.x + box.w && y <= box.y + box.h) showZone(id);
  }
});

document.getElementById('btn-run').addEventListener('click', start);
document.getElementById('btn-pause').addEventListener('click', () => { running = false; clearInterval(timer); telemetry.active = 0; paintTelemetry(); });
document.getElementById('btn-step').addEventListener('click', () => { running = false; clearInterval(timer); advance(); });
document.getElementById('btn-reset').addEventListener('click', () => { resetQuantum(); resetRun(); });
document.getElementById('speed').addEventListener('change', (ev) => { speed = Number(ev.target.value); if (running) start(); });
document.getElementById('workload').addEventListener('change', (ev) => { workload = ev.target.value; resetRun(); });
document.getElementById('deep').addEventListener('click', () => { deep = !deep; showZone(selected); });
document.getElementById('q-count').addEventListener('change', (ev) => { qubits = Number(ev.target.value); resetQuantum(); draw(); });
for (const type of ['X', 'H', 'Z', 'CNOT', 'M']) {
  document.getElementById(`gate-${type}`).addEventListener('click', () => addGate(type));
}
document.getElementById('ex-super').addEventListener('click', () => runExample('super'));
document.getElementById('ex-bell').addEventListener('click', () => runExample('bell'));
document.getElementById('ex-grover').addEventListener('click', () => runExample('grover'));
document.getElementById('marked').addEventListener('change', (ev) => { marked = Number(ev.target.value); });
document.getElementById('btn-tensor').addEventListener('click', () => {
  const mac = multiply(TENSOR_A, TENSOR_B);
  document.getElementById('tensor-out').textContent = mac.ops.map((op) => `cell ${op.i},${op.j}: ${op.product} → partial ${op.partial}`).join('\n') + `\nResult ${mac.out.map((r) => r.join(' ')).join(' | ')} · ${mac.macs} operations`;
});
document.getElementById('btn-photo').addEventListener('click', () => {
  const bytes = Number(document.getElementById('photo-bytes').value) || 64;
  const light = transfer(bytes, true);
  const wire = transfer(bytes, false);
  document.getElementById('photo-out').textContent = `Payload ${bytes} bytes. Photonic model ${light.time.toFixed(2)} ticks. Electrical model ${wire.time.toFixed(2)} ticks. Illustrative comparison, not a hardware benchmark.`;
  telemetry.photonic += 1;
  paintTelemetry();
});
for (const id of ['n0', 'n1', 'n2']) {
  document.getElementById(id).addEventListener('input', () => {
    neuroIn = ['n0', 'n1', 'n2'].map((key) => Number(document.getElementById(key).value));
    const layers = forward(neuroIn, NET);
    document.getElementById('neuro-out').textContent = `Hidden ${layers[1].map((v) => v.toFixed(2)).join(', ')} · output ${layers[2][0].toFixed(3)}`;
    telemetry.neuro = layers.flat().length;
    paintTelemetry();
    draw();
  });
}

window.addEventListener('resize', resize);
showZone('classical');
renderCircuit();
resetRun();
resize();
setInterval(() => { if (running) { pulse += 1; draw(); } }, 80);

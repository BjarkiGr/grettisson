import { applyGate, blochVector, classicalSearch, cloneState, createState, grover, ket, measure, probabilities } from './quantum.js';
import { NET, TENSOR_A, TENSOR_B, forward, multiply, neuronDetail, transfer } from './engines.js';
import { createDie } from './die.js';

const ZONES = {
  classical: {
    title: 'Classical compute cluster',
    reality: 'established',
    what: 'Ordinary cores for control, addresses, and exact arithmetic.',
    does: 'They prepare work, run familiar programs, and collect results from the other regions.',
    how: 'Each step is a normal instruction: read values, compute, write a result.',
    why: 'A mixed machine still needs a coordinator that can branch, schedule, and keep exact integers.',
    check: 'Established. General-purpose cores are shipping technology. Joining them to every other Oracle region is the speculative part.'
  },
  control: {
    title: 'Control and coordination',
    reality: 'speculative',
    what: 'The region that decides which specialist runs next.',
    does: 'It routes a workload to classical, tensor, quantum, or neural hardware and waits for the result.',
    how: 'In this model the route is the selected workload. Only the regions that stage actually uses become active.',
    why: 'Heterogeneous machines need a place that understands the whole job, not only one kind of arithmetic.',
    check: 'Speculative as a single Oracle controller. Real systems already schedule work across CPUs and accelerators, but not as this package.'
  },
  qpu: {
    title: 'Quantum processing unit',
    reality: 'emerging',
    what: 'A small simulated quantum processor with gates and measurement.',
    does: 'It updates a state vector and returns one classical outcome.',
    how: 'A gate is a reversible change to amplitudes. Measurement samples one outcome from the squared amplitudes.',
    why: 'Some problems can be written so that wrong answers interfere away. That is not useful for every task.',
    check: 'Emerging. Small quantum processors exist. This page is an educational state-vector model, not a physical QPU, and it is not joined to the other regions in a product.'
  },
  ai: {
    title: 'AI tensor engine',
    reality: 'emerging',
    what: 'A matrix unit built around multiply-accumulate operations.',
    does: 'It calculates each output cell as a dot product of a row and a column.',
    how: 'C[i,j] = sum over k of A[i,k] × B[k,j]. The animation follows those products and partial sums.',
    why: 'Graphics, science, and neural networks spend much of their time on this arithmetic.',
    check: 'Emerging to established. Tensor accelerators are used in real machines. This grid is a teaching model of that arithmetic.'
  },
  neuro: {
    title: 'Neuromorphic network',
    reality: 'emerging',
    what: 'Artificial neurons connected by weighted pathways.',
    does: 'Inputs propagate forward. Each neuron sums its inputs and keeps a positive activation.',
    how: 'activation = max(0, bias + sum of weight × input). The drawing uses those values.',
    why: 'The calculation is local to each neuron, unlike a clocked instruction stream.',
    check: 'Emerging. Neuromorphic chips are research and early products. This network is a tiny feed-forward model, not biological tissue.'
  },
  photonic: {
    title: 'Photonic interconnect',
    reality: 'emerging',
    what: 'Optical paths that carry data between regions.',
    does: 'A sender places a payload on a channel. The receiver accepts it when the pulse arrives.',
    how: 'The model time is setup + bytes / rate. The optical path uses a higher rate and a higher setup cost.',
    why: 'Moving large tiles can cost more energy than computing on them.',
    check: 'Emerging. Optical links exist in data centres. The comparison on this page is illustrative, not a measured benchmark, and on-package photonics is still difficult.'
  },
  memory: {
    title: 'High-bandwidth memory',
    reality: 'established',
    what: 'Shared memory for inputs, partial results, and measured outputs.',
    does: 'Every region reads staged data and writes results back.',
    how: 'The monitor counts bytes staged by the current workload.',
    why: 'Specialist regions still need a common place to exchange data.',
    check: 'Established as a memory idea. Stacking very wide memory beside every Oracle region is the speculative packaging.'
  }
};

const WORKLOADS = {
  traditional: { name: 'Traditional calculation', zones: ['classical', 'control', 'memory'] },
  ai: { name: 'AI inference', zones: ['classical', 'memory', 'photonic', 'ai'] },
  quantum: { name: 'Quantum search', zones: ['classical', 'photonic', 'qpu', 'memory'] },
  neural: { name: 'Neural signal processing', zones: ['neuro', 'memory'] },
  hybrid: { name: 'Hybrid workload', zones: ['classical', 'memory', 'photonic', 'ai', 'qpu', 'control'] }
};

const canvas = document.getElementById('die');
const die = createDie(canvas, (id) => showZone(id));
let qubits = 2;
let state = createState(qubits);
let readyState = cloneState(state);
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
let marked = 2;
let neuroIn = [0.4, 0.8, 0.2];
let hoodLevel = 'simple';
let hood = idleHood();
let history = [];
let flow = null;
let tensorAnim = null;
let selectedCell = { i: 0, j: 0 };
let measureFlash = 0;
let photoPulse = 0;

function emptyTelemetry() {
  return { classical: 0, ai: 0, quantum: 'idle', qubits: 0, neuro: 0, photonic: 0, memory: 0, active: 0, done: 0, probs: '' };
}

function idleHood() {
  return {
    simple: 'Choose a workload and run it. Only the regions that job uses will light up.',
    technical: 'The controller maps the workload onto classical, tensor, quantum, or neural steps.',
    engineering: 'Each step updates real values: registers of ordinary arithmetic, matrix accumulators, state amplitudes, or neuron activations.'
  };
}

function activeZones() {
  if (stepIndex === 0 || stepIndex >= stages.length) return [];
  return WORKLOADS[workload].zones.slice(0, Math.max(1, stepIndex));
}

function paintDie() {
  const layers = forward(neuroIn, NET);
  die.setModel({
    selected,
    live: activeZones(),
    flow,
    memory: telemetry.memory,
    pulse,
    state,
    tensorHot: !!tensorAnim,
    neuro: layers
  });
}

function showZone(id) {
  selected = id;
  const z = ZONES[id];
  document.getElementById('zone-panel').innerHTML = `<h2>${z.title}</h2>
    <span class="tag ${z.reality}">${z.reality}</span>
    <h3>What is it?</h3><p>${z.what}</p>
    <h3>What does it do?</h3><p>${z.does}</p>
    <h3>How does it work?</h3><p>${z.how}</p>
    <h3>Why does it matter?</h3><p>${z.why}</p>
    <h3>Reality check</h3><p>${z.check}</p>`;
  drawDiagram(id);
  paintDie();
}

function drawDiagram(id) {
  const c = document.getElementById('zone-diagram');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#12151b';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#8aa0b8';
  g.fillStyle = '#d5deea';
  g.font = '12px "IBM Plex Sans", sans-serif';
  if (id === 'ai') {
    g.fillText('row · column → partial sum', 12, 24);
    g.fillRect(16, 44, 36, 36);
    g.fillRect(70, 44, 36, 36);
    g.fillText('×', 112, 68);
    g.fillRect(140, 44, 48, 36);
  } else if (id === 'qpu') {
    g.beginPath();
    g.arc(70, 64, 36, 0, Math.PI * 2);
    g.stroke();
    g.fillText('state vector', 120, 68);
  } else if (id === 'neuro') {
    g.beginPath(); g.arc(40, 60, 10, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(120, 40, 10, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(120, 84, 10, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(50, 60); g.lineTo(110, 40); g.moveTo(50, 60); g.lineTo(110, 84); g.stroke();
  } else if (id === 'photonic') {
    g.beginPath(); g.moveTo(20, 64); g.lineTo(250, 64); g.stroke();
    g.beginPath(); g.arc(40 + (pulse % 20) * 10, 64, 4, 0, Math.PI * 2); g.fill();
  } else {
    g.fillText(ZONES[id].does, 12, 64);
  }
}

function renderCircuit() {
  const probs = probabilities(state);
  document.getElementById('q-state').textContent = 'Amplitudes: ' + Array.from(state.re, (re, i) => {
    const mag = Math.hypot(re, state.im[i]);
    return mag < 1e-6 ? '' : `${re.toFixed(3)}${state.im[i] < 0 ? '' : '+'}${state.im[i].toFixed(3)}i ${ket(i, state.qubits)}`;
  }).filter(Boolean).join('  ');
  document.getElementById('q-probs').textContent = probs.map((p, i) => `${ket(i, state.qubits)} ${(p * 100).toFixed(1)}%`).join(' · ');
  document.getElementById('q-measure').textContent = lastMeasure == null
    ? 'No measurement yet. A measurement returns one possible outcome of the current state.'
    : `Measured ${lastMeasure} (${lastMeasure.toString(2).padStart(state.qubits, '0')}). This is one simulated outcome.`;
  document.getElementById('circuit').textContent = circuit.map(gateLabel).join('  ') || 'Empty circuit. Start is |0…0⟩.';
  const bloch = blochVector(state, 0);
  document.getElementById('bloch-readout').textContent = `Qubit 0 Bloch vector x ${bloch.x.toFixed(2)}, y ${bloch.y.toFixed(2)}, z ${bloch.z.toFixed(2)}. Length ${bloch.purity.toFixed(2)}. A length below 1 means this qubit is entangled with another and its own state is mixed.`;
  drawBloch();
  drawCircuitView();
  drawEntangle();
}

function gateLabel(g) {
  if (g.type === 'CNOT') return `CNOT ${g.control}->${g.target}`;
  if (g.type === 'ORACLE' || g.type === 'DIFFUSE') return g.type;
  return `${g.type}${g.qubit ?? ''}`;
}

function addGate(type) {
  const qubit = Math.min(state.qubits - 1, Number(document.getElementById('q-qubit').value));
  let target = Math.min(state.qubits - 1, Number(document.getElementById('q-target').value));
  if (type === 'CNOT' && target === qubit) target = (qubit + 1) % state.qubits;
  if (type === 'CNOT' && state.qubits < 2) return;
  const gate = type === 'CNOT' ? { type, control: qubit, target } : { type, qubit };
  circuit.push(gate);
  const measured = applyGate(state, gate);
  if (measured != null) {
    lastMeasure = measured;
    measureFlash = 12;
  } else {
    readyState = cloneState(state);
  }
  telemetry.quantum = type === 'M' ? 'measured' : `${circuit.length} gates`;
  telemetry.qubits = state.qubits;
  telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
  hood = {
    simple: type === 'M' ? 'The measurement returned one possible outcome.' : `A ${type} gate changed the quantum state.`,
    technical: type === 'M' ? 'Probabilities collapsed onto the measured bit string.' : 'The state vector was updated. The Bloch sphere shows qubit 0.',
    engineering: type === 'M' ? 'The simulator sampled from the squared amplitudes, then set that outcome’s amplitude to 1.' : 'Amplitudes were mixed by the gate matrix. Probabilities are the squared magnitudes.'
  };
  renderCircuit();
  paintHood();
  paintTelemetry();
  paintDie();
}

function resetQuantum() {
  state = createState(qubits);
  readyState = cloneState(state);
  circuit = [];
  lastMeasure = null;
  document.getElementById('q-repeat').textContent = '';
  renderCircuit();
}

function runExample(name) {
  resetQuantum();
  if (name === 'super') {
    qubits = 1;
    resetQuantum();
    document.getElementById('q-count').value = '1';
    addGate('H');
    logLine('Hadamard on |0⟩ gives equal chances of 0 and 1. The qubit is not in two places; measurement returns one outcome.');
  } else if (name === 'bell') {
    qubits = 2;
    resetQuantum();
    document.getElementById('q-count').value = '2';
    circuit.push({ type: 'H', qubit: 0 });
    applyGate(state, { type: 'H', qubit: 0 });
    circuit.push({ type: 'CNOT', control: 0, target: 1 });
    applyGate(state, { type: 'CNOT', control: 0, target: 1 });
    readyState = cloneState(state);
    renderCircuit();
    logLine('The Bell state correlates the qubits. Measuring one tells you the other. The picture shows joint outcomes, not a signal flying between them.');
  } else {
    qubits = 2;
    document.getElementById('q-count').value = '2';
    const result = grover(2, marked);
    state = result.state;
    readyState = cloneState(state);
    circuit = [{ type: 'H', qubit: 0 }, { type: 'H', qubit: 1 }, { type: 'ORACLE' }, { type: 'DIFFUSE' }];
    lastMeasure = null;
    renderCircuit();
    const classical = classicalSearch(4, marked);
    logLine(`Grover raised the marked answer ${marked}. Peak probability ${(Math.max(...probabilities(state)) * 100).toFixed(1)}%. Classical search checked ${classical.length} entries.`);
  }
  paintDie();
}

function stagesFor(id) {
  if (id === 'traditional') {
    return [() => {
      telemetry.classical = 1;
      telemetry.memory = 8;
      telemetry.done += 1;
      flow = { from: 'classical', to: 'memory' };
      hood = {
        simple: 'The classical cores are adding 25 and 17.',
        technical: 'A general-purpose core performs the addition and writes the result.',
        engineering: `The sum is ${25 + 17}, computed directly in the classical step.`
      };
      return `Classical result: ${25 + 17}.`;
    }];
  }
  if (id === 'ai') {
    const mac = multiply(TENSOR_A, TENSOR_B);
    return [
      () => { telemetry.classical = 1; telemetry.memory = 32; flow = { from: 'classical', to: 'memory' }; hood = stepHood('The classical cores stage the matrices.', 'Input tiles are written into memory.', '32 bytes are staged for the tensor engine.'); return 'Classical cores staged the matrices.'; },
      () => { telemetry.photonic += 1; flow = { from: 'memory', to: 'ai' }; hood = stepHood('Light carries the matrix to the AI engine.', 'The photonic link moves the staged tile.', `The model transfer takes ${transfer(32, true).time.toFixed(2)} ticks.`); return `Photonic link moved 32 bytes in ${transfer(32, true).time.toFixed(2)} model ticks.`; },
      () => { telemetry.ai = 1; telemetry.done += mac.macs; flow = { from: 'ai', to: 'memory' }; startTensor(); hood = stepHood('The AI engine is multiplying two groups of numbers.', 'The tensor engine performs multiply-accumulate operations.', 'Each output element is the dot product of a row and a column.'); return `Tensor result ${mac.out.map((r) => r.join(' ')).join(' | ')} after ${mac.macs} multiply-accumulates.`; }
    ];
  }
  if (id === 'quantum') {
    return [
      () => { telemetry.classical = 1; flow = { from: 'classical', to: 'control' }; hood = stepHood('The classical cores name the marked answer.', 'A classical step chooses which item the search should find.', `Marked index ${marked}.`); return 'Classical cores named the marked answer.'; },
      () => { telemetry.photonic += 1; flow = { from: 'classical', to: 'qpu' }; hood = stepHood('The search request travels to the quantum unit.', 'The photonic link carries the circuit request.', 'This transfer is a simulated optical hop.'); return 'The circuit request crossed the photonic link.'; },
      () => {
        const result = grover(2, marked);
        state = result.state;
        readyState = cloneState(state);
        qubits = 2;
        circuit = [{ type: 'H', qubit: 0 }, { type: 'H', qubit: 1 }, { type: 'ORACLE' }, { type: 'DIFFUSE' }];
        telemetry.quantum = 'search complete';
        telemetry.qubits = 2;
        telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
        const outcome = probabilities(state).indexOf(Math.max(...probabilities(state)));
        telemetry.done += 1;
        flow = { from: 'qpu', to: 'memory' };
        hood = stepHood('The quantum unit searches a tiny set of answers.', 'Amplitude amplification raises the marked state.', `Peak probability is on outcome ${outcome}. This is an educational circuit, not a claim that quantum search always wins.`);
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
      flow = { from: 'neuro', to: 'memory' };
      hood = stepHood('The neural network passes the input pattern forward.', 'Each neuron sums weighted inputs and keeps a positive activation.', `Output activation ${layers.at(-1)[0].toFixed(3)}.`);
      drawNeuroView();
      return `Network output ${layers.at(-1)[0].toFixed(3)}.`;
    }];
  }
  const mac = multiply(TENSOR_A, TENSOR_B);
  return [
    () => { telemetry.classical = 1; telemetry.memory = 40; flow = { from: 'classical', to: 'memory' }; hood = stepHood('Classical cores prepare the hybrid inputs.', 'Ordinary cores stage the data.', '40 bytes are staged.'); return 'Classical cores prepared the hybrid inputs.'; },
    () => { telemetry.photonic += 1; flow = { from: 'memory', to: 'ai' }; hood = stepHood('The matrix tile travels on the optical link.', 'Photonic transfer moves the tile.', 'Illustrative optical hop.'); return 'Photonic interconnect carried the matrix tile.'; },
    () => { telemetry.ai = 1; startTensor(); flow = { from: 'ai', to: 'control' }; hood = stepHood('The AI engine multiplies the matrix.', 'Multiply-accumulate operations fill the output.', `First output cell ${mac.out[0][0]}.`); return `AI engine produced ${mac.out[0][0]} in the first output cell.`; },
    () => {
      const result = grover(2, marked);
      state = result.state;
      readyState = cloneState(state);
      telemetry.quantum = 'hybrid search';
      telemetry.qubits = 2;
      telemetry.probs = probabilities(state).map((p) => p.toFixed(2)).join(', ');
      flow = { from: 'control', to: 'qpu' };
      hood = stepHood('The quantum unit runs only the small search stage.', 'Grover amplification is one part of the hybrid job.', 'Quantum hardware is not required for the matrix step.');
      renderCircuit();
      return 'QPU ran the small search stage only.';
    },
    () => {
      telemetry.classical = 1;
      telemetry.done += 1;
      flow = { from: 'qpu', to: 'classical' };
      hood = stepHood('Classical cores collect the hybrid result.', 'The coordinator combines the matrix and the search peak.', `Tensor cells ${mac.out.flat().join(', ')}.`);
      return `Classical cores combined tensor cell ${mac.out.flat().join(', ')} with search peak ${probabilities(state).indexOf(Math.max(...probabilities(state)))}.`;
    }
  ];
}

function stepHood(simple, technical, engineering) {
  return { simple, technical, engineering };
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
    flow = null;
    clearInterval(timer);
    document.getElementById('status').textContent = 'Complete';
    paintTelemetry();
    paintDie();
    return;
  }
  const text = stages[stepIndex]();
  stepIndex += 1;
  telemetry.active = running ? 1 : 0;
  history.push(telemetry.done);
  logLine(text);
  document.getElementById('status').textContent = WORKLOADS[workload].name;
  paintHood();
  paintTelemetry();
  paintDie();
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
  history = [];
  flow = null;
  hood = idleHood();
  log = [];
  document.getElementById('timeline').textContent = WORKLOADS[workload].name;
  document.getElementById('status').textContent = 'Idle';
  paintHood();
  paintTelemetry();
  paintDie();
}

function paintHood() {
  document.getElementById('hood').textContent = hood[hoodLevel];
}

function paintTelemetry() {
  const live = activeZones();
  const chips = [
    ['status', document.getElementById('status').textContent, true],
    ['workload', WORKLOADS[workload].name, stepIndex > 0],
    ['regions', (stepIndex >= stages.length ? WORKLOADS[workload].zones : live).join(', ') || 'quiet', stepIndex > 0],
    ['operations', String(telemetry.done), telemetry.done > 0],
    ['memory', `${telemetry.memory} B`, telemetry.memory > 0],
    ['transfers', String(telemetry.photonic), telemetry.photonic > 0],
    ['quantum', telemetry.quantum, telemetry.qubits > 0],
    ['neuro', String(telemetry.neuro), telemetry.neuro > 0]
  ];
  const box = document.getElementById('monitor');
  box.replaceChildren();
  for (const [name, value, on] of chips) {
    const el = document.createElement('span');
    el.className = on ? 'chip live' : 'chip';
    el.textContent = `${name} ${value}`;
    box.append(el);
  }
  drawSpark();
}

function drawSpark() {
  const c = document.getElementById('spark');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#d7a15a';
  g.beginPath();
  const max = Math.max(1, ...history);
  history.forEach((v, i) => {
    const x = history.length < 2 ? 8 : 8 + (i / (history.length - 1)) * (c.width - 16);
    const y = c.height - 8 - (v / max) * (c.height - 16);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  });
  g.stroke();
}

function drawBloch() {
  const c = document.getElementById('bloch');
  const g = c.getContext('2d');
  const v = blochVector(state, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#7ec8e3';
  g.beginPath();
  g.arc(110, 110, 78, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(110, 110, 78, 28, 0, 0, Math.PI * 2);
  g.stroke();
  const x = 110 + v.x * 70;
  const y = 110 - v.z * 70;
  g.strokeStyle = '#f4f7fb';
  g.beginPath();
  g.moveTo(110, 110);
  g.lineTo(x, y);
  g.stroke();
  g.fillStyle = measureFlash > 0 ? '#ffffff' : '#7ec8e3';
  g.beginPath();
  g.arc(x, y, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d5deea';
  g.font = '12px "IBM Plex Sans", sans-serif';
  g.fillText('|0⟩', 100, 24);
  g.fillText('|1⟩', 100, 208);
}

function drawCircuitView() {
  const c = document.getElementById('circuit-view');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const wires = Math.max(1, state.qubits);
  for (let q = 0; q < wires; q++) {
    const y = 28 + q * 36;
    g.strokeStyle = '#7ec8e3';
    g.beginPath();
    g.moveTo(16, y);
    g.lineTo(c.width - 12, y);
    g.stroke();
    g.fillStyle = '#d5deea';
    g.fillText(`q${q}`, 18, y - 6);
  }
  circuit.forEach((gate, i) => {
    const x = 56 + i * 42;
    const q = gate.qubit ?? gate.control ?? 0;
    const y = 28 + q * 36;
    g.fillStyle = i === circuit.length - 1 ? '#d7a15a' : '#24343c';
    g.fillRect(x, y - 12, 28, 24);
    g.fillStyle = '#f4f7fb';
    g.fillText(gate.type === 'CNOT' ? '⊕' : gate.type[0], x + 8, y + 4);
    if (gate.type === 'CNOT') {
      const y2 = 28 + gate.target * 36;
      g.strokeStyle = '#f4f7fb';
      g.beginPath();
      g.moveTo(x + 14, y);
      g.lineTo(x + 14, y2);
      g.stroke();
    }
  });
}

function drawEntangle() {
  const c = document.getElementById('entangle');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const probs = probabilities(state);
  g.fillStyle = '#d5deea';
  g.font = '12px "IBM Plex Sans", sans-serif';
  g.fillText('Joint outcomes', 10, 18);
  probs.forEach((p, i) => {
    const y = 32 + i * 28;
    g.fillStyle = '#24343c';
    g.fillRect(10, y, 180, 16);
    g.fillStyle = '#7ec8e3';
    g.fillRect(10, y, 180 * p, 16);
    g.fillStyle = '#0e1014';
    g.fillText(ket(i, state.qubits), 14, y + 12);
  });
}

function renderMatrices() {
  const mac = multiply(TENSOR_A, TENSOR_B);
  const step = tensorAnim ? tensorAnim.step : mac.ops.length;
  const op = tensorAnim ? mac.ops[Math.min(Math.max(step - 1, 0), mac.ops.length - 1)] : { i: selectedCell.i, j: selectedCell.j, k: TENSOR_B.length - 1, product: 0, partial: 0 };
  const root = document.getElementById('matrix-grid');
  root.replaceChildren();
  root.append(matrixEl('A', TENSOR_A, op, 'a'), matrixEl('B', TENSOR_B, op, 'b'), matrixEl('C', partialC(mac, step), op, 'c'));
  const cell = selectedCell;
  const terms = TENSOR_A[cell.i].map((v, k) => `${v}×${TENSOR_B[k][cell.j]}`).join(' + ');
  const active = tensorAnim ? ` Active product ${op.product}, partial sum ${op.partial} for C[${op.i},${op.j}].` : '';
  document.getElementById('tensor-cell').textContent = `Cell C[${cell.i},${cell.j}] = ${terms} = ${mac.out[cell.i][cell.j]}.${active}`;
}

function partialC(mac, step) {
  const out = mac.out.map((row) => row.map(() => ''));
  for (let n = 0; n < step && n < mac.ops.length; n++) {
    const op = mac.ops[n];
    out[op.i][op.j] = op.partial;
  }
  return out;
}

function matrixEl(name, data, op, kind) {
  const wrap = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = name;
  wrap.append(title);
  const grid = document.createElement('div');
  grid.className = 'matrix';
  grid.style.gridTemplateColumns = `repeat(${data[0].length}, 48px)`;
  data.forEach((row, i) => row.forEach((value, j) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = value === '' ? '·' : String(value);
    const hot = kind === 'a' ? i === op.i : kind === 'b' ? j === op.j : i === op.i && j === op.j;
    if (hot) b.className = 'hot';
    if (kind === 'c') {
      b.classList.add('out');
      b.addEventListener('click', () => { selectedCell = { i, j }; renderMatrices(); });
    }
    grid.append(b);
  }));
  wrap.append(grid);
  return wrap;
}

function startTensor() {
  const mac = multiply(TENSOR_A, TENSOR_B);
  const parallel = document.getElementById('tensor-parallel').checked;
  tensorAnim = { step: parallel ? mac.ops.length : 0 };
  const tick = () => {
    if (!tensorAnim) return;
    renderMatrices();
    if (!parallel && tensorAnim.step < mac.ops.length) {
      tensorAnim.step += 1;
      setTimeout(tick, 280);
    } else {
      document.getElementById('tensor-out').textContent = `Result ${mac.out.map((r) => r.join(' ')).join(' | ')} · ${mac.macs} operations`;
      tensorAnim = parallel ? tensorAnim : null;
      renderMatrices();
      paintDie();
    }
  };
  tick();
}

function drawNeuroView() {
  const c = document.getElementById('neuro-view');
  const g = c.getContext('2d');
  const layers = forward(neuroIn, NET);
  g.clearRect(0, 0, c.width, c.height);
  layers.forEach((layer, li) => {
    layer.forEach((value, ni) => {
      const x = 40 + li * 150;
      const y = 36 + ni * 58;
      if (li < layers.length - 1) {
        layers[li + 1].forEach((_, nj) => {
          g.strokeStyle = 'rgba(201,160,255,0.45)';
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(40 + (li + 1) * 150, 36 + nj * 58);
          g.stroke();
        });
      }
      g.beginPath();
      g.fillStyle = `rgba(201,160,255,${0.25 + Math.min(1, Math.abs(value)) * 0.7})`;
      g.arc(x, y, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e7edf5';
      g.fillText(value.toFixed(2), x + 18, y + 4);
    });
  });
  document.getElementById('neuro-out').textContent = `Hidden ${layers[1].map((v) => v.toFixed(2)).join(', ')} · output ${layers[2][0].toFixed(3)}`;
}

function drawPhotoView() {
  const c = document.getElementById('photo-view');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#f4f7fb';
  g.beginPath();
  g.moveTo(24, 60);
  g.lineTo(c.width - 24, 60);
  g.stroke();
  if (photoPulse > 0) {
    const x = 24 + ((40 - photoPulse) / 40) * (c.width - 48);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x, 60, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#d5deea';
  g.fillText('memory', 24, 28);
  g.fillText('AI engine', c.width - 90, 28);
}

document.getElementById('btn-run').addEventListener('click', start);
document.getElementById('btn-pause').addEventListener('click', () => { running = false; clearInterval(timer); telemetry.active = 0; paintTelemetry(); });
document.getElementById('btn-step').addEventListener('click', () => { running = false; clearInterval(timer); advance(); });
document.getElementById('btn-reset').addEventListener('click', () => { resetQuantum(); resetRun(); });
document.getElementById('btn-fit').addEventListener('click', () => die.fit());
document.getElementById('speed').addEventListener('change', (ev) => { speed = Number(ev.target.value); if (running) start(); });
document.getElementById('workload').addEventListener('change', (ev) => { workload = ev.target.value; resetRun(); });
document.getElementById('hood-levels').addEventListener('click', (ev) => {
  const level = ev.target.dataset?.level;
  if (!level) return;
  hoodLevel = level;
  for (const b of document.querySelectorAll('#hood-levels button')) b.classList.toggle('on', b.dataset.level === level);
  paintHood();
});
document.getElementById('q-count').addEventListener('change', (ev) => { qubits = Number(ev.target.value); resetQuantum(); paintDie(); });
for (const type of ['X', 'H', 'Z', 'CNOT', 'M']) {
  document.getElementById(`gate-${type}`).addEventListener('click', () => addGate(type));
}
document.getElementById('ex-super').addEventListener('click', () => runExample('super'));
document.getElementById('ex-bell').addEventListener('click', () => runExample('bell'));
document.getElementById('ex-grover').addEventListener('click', () => runExample('grover'));
document.getElementById('marked').addEventListener('change', (ev) => { marked = Number(ev.target.value); });
document.getElementById('btn-repeat').addEventListener('click', () => {
  const counts = Array(1 << readyState.qubits).fill(0);
  for (let n = 0; n < 24; n++) {
    const sample = cloneState(readyState);
    counts[measure(sample)] += 1;
  }
  document.getElementById('q-repeat').textContent = `24 fresh measurements of the prepared state: ${counts.map((c, i) => `${ket(i, readyState.qubits)} × ${c}`).join(', ')}. Each trial is one possible outcome.`;
});
document.getElementById('btn-tensor').addEventListener('click', () => {
  telemetry.ai = 1;
  startTensor();
  paintDie();
});
document.getElementById('btn-photo').addEventListener('click', () => {
  const bytes = Number(document.getElementById('photo-bytes').value) || 64;
  const light = transfer(bytes, true);
  const wire = transfer(bytes, false);
  telemetry.photonic += 1;
  photoPulse = 40;
  flow = { from: 'memory', to: 'ai' };
  document.getElementById('photo-out').textContent = `Source memory, destination AI engine. Payload ${bytes} bytes. Transfers ${telemetry.photonic}. Photonic model ${light.time.toFixed(2)} ticks, status arrived. Electrical model ${wire.time.toFixed(2)} ticks. Illustrative comparison, not a hardware benchmark.`;
  paintTelemetry();
  paintDie();
});
for (const id of ['n0', 'n1', 'n2']) {
  document.getElementById(id).addEventListener('input', () => {
    neuroIn = ['n0', 'n1', 'n2'].map((key) => Number(document.getElementById(key).value));
    telemetry.neuro = forward(neuroIn, NET).flat().length;
    drawNeuroView();
    paintTelemetry();
    paintDie();
  });
}
document.getElementById('neuro-view').addEventListener('click', () => {
  const detail = neuronDetail(neuroIn, NET, 0, 0);
  document.getElementById('neuron-inspect').textContent = `Hidden neuron 0 inputs ${detail.inputs.map((v) => v.toFixed(2)).join(', ')}. Weights ${detail.weights.join(', ')}. Bias ${detail.bias}. Sum ${detail.sum.toFixed(2)}. Activation ${detail.activation.toFixed(2)}.`;
});

window.addEventListener('resize', () => die.resize());
showZone('classical');
renderCircuit();
renderMatrices();
drawNeuroView();
drawPhotoView();
resetRun();
die.resize();
setInterval(() => {
  pulse += 1;
  if (measureFlash > 0) measureFlash -= 1;
  if (photoPulse > 0) photoPulse -= 1;
  if (running || photoPulse > 0 || measureFlash > 0) {
    paintDie();
    drawPhotoView();
    if (measureFlash > 0) drawBloch();
  }
}, 80);

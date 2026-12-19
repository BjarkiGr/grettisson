/** Small state-vector simulator. Educational, not a model of physical hardware. */

export function createState(qubits) {
  const n = Math.max(1, Math.min(4, qubits | 0));
  const dim = 1 << n;
  const re = new Float64Array(dim);
  const im = new Float64Array(dim);
  re[0] = 1;
  return { qubits: n, re, im };
}

export function cloneState(state) {
  return { qubits: state.qubits, re: state.re.slice(), im: state.im.slice() };
}

function bit(index, qubit) {
  return (index >> qubit) & 1;
}

export function applyX(state, qubit) {
  const dim = state.re.length;
  for (let i = 0; i < dim; i++) {
    if (bit(i, qubit)) continue;
    const j = i | (1 << qubit);
    swap(state, i, j);
  }
}

export function applyZ(state, qubit) {
  for (let i = 0; i < state.re.length; i++) {
    if (!bit(i, qubit)) continue;
    state.re[i] *= -1;
    state.im[i] *= -1;
  }
}

export function applyH(state, qubit) {
  const dim = state.re.length;
  const s = Math.SQRT1_2;
  for (let i = 0; i < dim; i++) {
    if (bit(i, qubit)) continue;
    const j = i | (1 << qubit);
    const ar = state.re[i];
    const ai = state.im[i];
    const br = state.re[j];
    const bi = state.im[j];
    state.re[i] = (ar + br) * s;
    state.im[i] = (ai + bi) * s;
    state.re[j] = (ar - br) * s;
    state.im[j] = (ai - bi) * s;
  }
}

export function applyCNOT(state, control, target) {
  if (control === target) throw new Error('CNOT needs two different qubits');
  const dim = state.re.length;
  for (let i = 0; i < dim; i++) {
    if (!bit(i, control) || bit(i, target)) continue;
    swap(state, i, i | (1 << target));
  }
}

export function probabilities(state) {
  return Array.from(state.re, (re, i) => re * re + state.im[i] * state.im[i]);
}

export function measure(state, random = Math.random) {
  const probs = probabilities(state);
  let pick = random();
  let outcome = probs.length - 1;
  for (let i = 0; i < probs.length; i++) {
    pick -= probs[i];
    if (pick <= 0) {
      outcome = i;
      break;
    }
  }
  state.re.fill(0);
  state.im.fill(0);
  state.re[outcome] = 1;
  return outcome;
}

export function applyGate(state, gate) {
  if (gate.type === 'X') applyX(state, gate.qubit);
  else if (gate.type === 'H') applyH(state, gate.qubit);
  else if (gate.type === 'Z') applyZ(state, gate.qubit);
  else if (gate.type === 'CNOT') applyCNOT(state, gate.control, gate.target);
  else if (gate.type === 'M') return measure(state, gate.random);
  else throw new Error(`Unknown gate ${gate.type}`);
  return null;
}

export function ket(index, qubits) {
  return `|${index.toString(2).padStart(qubits, '0')}⟩`;
}

export function grover(qubits, marked) {
  const state = createState(qubits);
  const dim = 1 << qubits;
  if (marked < 0 || marked >= dim) throw new Error('Marked answer is outside the search set');
  for (let q = 0; q < qubits; q++) applyH(state, q);
  const iterations = qubits === 2 ? 1 : 2;
  const history = [{ label: 'Equal superposition', probs: probabilities(state) }];
  for (let step = 0; step < iterations; step++) {
    state.re[marked] *= -1;
    state.im[marked] *= -1;
    history.push({ label: `Oracle marks ${marked}`, probs: probabilities(state) });
    diffuse(state);
    history.push({ label: `Amplitude amplification ${step + 1}`, probs: probabilities(state) });
  }
  return { state, history, iterations };
}

function diffuse(state) {
  const n = state.re.length;
  let meanRe = 0;
  let meanIm = 0;
  for (let i = 0; i < n; i++) {
    meanRe += state.re[i];
    meanIm += state.im[i];
  }
  meanRe /= n;
  meanIm /= n;
  for (let i = 0; i < n; i++) {
    state.re[i] = 2 * meanRe - state.re[i];
    state.im[i] = 2 * meanIm - state.im[i];
  }
}

function swap(state, i, j) {
  const re = state.re[i];
  const im = state.im[i];
  state.re[i] = state.re[j];
  state.im[i] = state.im[j];
  state.re[j] = re;
  state.im[j] = im;
}

/** Reduced Bloch vector for one qubit. Mixed reduced states sit inside the sphere. */
export function blochVector(state, qubit) {
  const dim = state.re.length;
  let r00 = 0;
  let r11 = 0;
  let r01re = 0;
  let r01im = 0;
  for (let i = 0; i < dim; i++) {
    if ((i >> qubit) & 1) continue;
    const j = i | (1 << qubit);
    const a0r = state.re[i];
    const a0i = state.im[i];
    const a1r = state.re[j];
    const a1i = state.im[j];
    r00 += a0r * a0r + a0i * a0i;
    r11 += a1r * a1r + a1i * a1i;
    r01re += a0r * a1r + a0i * a1i;
    r01im += a0i * a1r - a0r * a1i;
  }
  const x = 2 * r01re;
  const y = -2 * r01im;
  const z = r00 - r11;
  return { x, y, z, purity: Math.hypot(x, y, z) };
}

export function classicalSearch(size, marked) {
  const checks = [];
  for (let i = 0; i < size; i++) {
    checks.push(i);
    if (i === marked) break;
  }
  return checks;
}

/** Deterministic educational thermal model. Not a full processor power model. */

export const COOLERS = {
  passive: { name: 'Passive cooling', conductance: 0.18 },
  basic: { name: 'Basic air cooling', conductance: 0.38 },
  performance: { name: 'High-performance air cooling', conductance: 0.62 },
  liquid: { name: 'Liquid cooling', conductance: 0.84 }
};

export function dynamicPower(capacitance, voltage, frequency) {
  return capacitance * voltage * voltage * frequency;
}

export function createThermal(options = {}) {
  return {
    load: options.load ?? 0.25,
    voltage: options.voltage ?? 1.1,
    frequency: options.frequency ?? 3.6,
    capacitance: options.capacitance ?? 18,
    cooler: options.cooler ?? 'basic',
    ambient: options.ambient ?? 28,
    threshold: options.threshold ?? 90,
    temperature: options.temperature ?? 34,
    throttled: false,
    time: 0
  };
}

export function stepThermal(state, dt = 0.25) {
  const cooler = COOLERS[state.cooler] || COOLERS.basic;
  const freq = state.throttled ? state.frequency * 0.62 : state.frequency;
  const activity = 0.15 + state.load * 0.85;
  const power = dynamicPower(state.capacitance, state.voltage, freq) * activity;
  const heatIn = power * 0.16;
  const heatOut = (state.temperature - state.ambient) * cooler.conductance;
  state.temperature += (heatIn - heatOut) * dt;
  state.temperature = Math.max(state.ambient, state.temperature);
  if (state.temperature >= state.threshold) state.throttled = true;
  if (state.throttled && state.temperature < state.threshold - 6) state.throttled = false;
  state.time += dt;
  return snapshot(state, power, freq);
}

export function snapshot(state, power, freq) {
  const cooler = COOLERS[state.cooler] || COOLERS.basic;
  const usedFreq = freq ?? (state.throttled ? state.frequency * 0.62 : state.frequency);
  const usedPower = power ?? dynamicPower(state.capacitance, state.voltage, usedFreq) * (0.15 + state.load * 0.85);
  return {
    load: state.load,
    voltage: state.voltage,
    frequency: usedFreq,
    requestedFrequency: state.frequency,
    power: usedPower,
    temperature: state.temperature,
    throttled: state.throttled,
    cooler: cooler.name,
    threshold: state.threshold,
    time: state.time
  };
}

export function runUntil(state, seconds, dt = 0.25) {
  const frames = [];
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) frames.push(stepThermal(state, dt));
  return frames;
}

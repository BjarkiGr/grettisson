// =========================================================
// Event-driven simulation engine.
//
// Combinational: wires map output pins -> input pins. A dirty-set of
// components is processed in waves until stable (settle()).
// Sequential: tick() advances a time counter, applies clock-edge state
// updates (updateSequential) and ticks child macros so nested sequential
// logic stays in sync. Deterministic; a max-wave guard reports
// combinational feedback instead of hanging.
// Pure logic - no DOM - so Node can unit-test it.
// =========================================================
import { defOf, pinsOf } from './component.js';
import { eq, defaultValue } from './value.js';

const MAX_WAVES = 1000; // guard against combinational feedback / oscillation

export class Simulator {
  constructor(circuit) {
    this.circuit = circuit;
    this.queue = new Set();
    this.waves = 0;
    this.oscillating = false;
    this.listeners = [];
    this.time = 0;
  }

  onChange(fn) { this.listeners.push(fn); }
  emit(event) { for (const fn of this.listeners) fn(event); }

  invalidate(compId) {
    if (this.circuit.getComponent(compId)) this.queue.add(compId);
  }

  // Reset every input from its wire source (or the pin default) so the
  // circuit reflects the current topology before settling.
  syncInputs() {
    for (const comp of this.circuit.components.values()) {
      const def = defOf(comp);
      const inputs = pinsOf(comp).inputs;
      for (let i = 0; i < inputs.length; i++) {
        const wire = this.circuit.wireToInput(comp.id, i);
        if (wire) {
          const src = this.circuit.getComponent(wire.from.comp);
          comp.in[i] = src ? src.out[wire.from.pin] : defaultValue(inputs[i].width);
        } else {
          comp.in[i] = defaultValue(inputs[i].width);
        }
      }
      // Initialise clock-edge memory once so the first edge is detected.
      if (def.sequential && def.clockInput != null && def.clockInput >= 0 &&
          !Object.prototype.hasOwnProperty.call(comp.state, '__prevClk')) {
        comp.state.__prevClk = comp.in[def.clockInput] ? 1 : 0;
      }
    }
  }

  // Evaluate until stable. Returns { settled, waves }.
  settle() {
    this.oscillating = false;
    this.waves = 0;
    this.queue.clear();
    this.syncInputs();
    for (const id of this.circuit.components.keys()) this.queue.add(id);
    let guard = 0;
    while (this.queue.size > 0) {
      if (guard >= MAX_WAVES) { this.oscillating = true; break; }
      const batch = [...this.queue];
      this.queue.clear();
      for (const id of batch) this.process(id);
      guard++;
      this.waves = guard;
    }
    this.emit({ type: 'settled', waves: this.waves, oscillating: this.oscillating });
    return { settled: !this.oscillating, waves: this.waves };
  }

  process(compId) {
    const comp = this.circuit.getComponent(compId);
    if (!comp) return;
    const def = defOf(comp);
    const oldOut = comp.out.map((v) => (Array.isArray(v) ? v.slice() : v));
    def.evaluate(comp, this);
    const outputs = pinsOf(comp).outputs;
    for (let i = 0; i < outputs.length; i++) {
      if (!eq(oldOut[i], comp.out[i])) {
        for (const wire of this.circuit.wiresFromOutput(compId, i)) {
          const target = this.circuit.getComponent(wire.to.comp);
          if (!target) continue;
          target.in[wire.to.pin] = comp.out[i];
          this.queue.add(wire.to.comp);
        }
      }
    }
  }

  // Advance one simulation tick: settle combinationally, apply sequential
  // clock-edge updates, tick child macros, then settle again so changes
  // propagate. Returns the new time.
  tick() {
    this.time++;
    this.settle();
    this.updateSequential();
    this.tickMacros();
    this.settle();
    this.emit({ type: 'tick', time: this.time });
    return this.time;
  }

  // Detect clock edges on sequential components and apply state updates.
  updateSequential() {
    for (const comp of this.circuit.components.values()) {
      const def = defOf(comp);
      if (!def.sequential) continue;
      const clkIdx = def.clockInput;
      if (clkIdx == null || clkIdx < 0) continue;
      const clk = comp.in[clkIdx] ? 1 : 0;
      const prev = comp.state.__prevClk;
      const rising = !prev && clk;
      const falling = prev && !clk;
      if ((def.edge !== 'falling' && rising) || (def.edge !== 'rising' && falling)) {
        if (def.onEdge) def.onEdge(comp, this);
      }
      comp.state.__prevClk = clk;
    }
  }

  // Tick child sub-circuits (MACRO presets and composite components such
  // as CPU8) whose internals contain sequential logic, so nested state
  // advances in step with the parent clock.
  tickMacros() {
    for (const comp of this.circuit.components.values()) {
      if (!comp._subSim) continue;
      if (!comp._sub || !circuitHasSequential(comp._sub)) continue;
      comp._subSim.tick();
    }
  }
}

function circuitHasSequential(circuit) {
  for (const comp of circuit.components.values()) {
    if (defOf(comp).sequential) return true;
  }
  return false;
}
// =========================================================
// Input / output components: Switch, LED, HIGH, LOW, Clock.
// The Clock is a periodic source; its output follows the
// simulator's tick counter so sequential logic can be clocked.
// =========================================================
import { register } from '../core/registry.js';
import { numToBits } from '../core/value.js';

// Switch: a manual input. props.value is the current bit; the editor
// toggles it and re-settles. Output Q follows props.value.
register({
  type: 'SWITCH',
  label: 'Switch',
  category: 'Input / Output',
  inputs: [],
  outputs: ['Q'],
  size: { w: 58, h: 58 },
  defaultProps: () => ({ value: 0 }),
  evaluate(comp) {
    comp.out[0] = comp.props.value ? 1 : 0;
  },
});

// LED: a manual output with no logic. The renderer shows comp.in[0].
register({
  type: 'LED',
  label: 'LED',
  category: 'Input / Output',
  inputs: ['A'],
  outputs: [],
  size: { w: 58, h: 58 },
  evaluate() { /* no outputs */ },
});

// Constant sources.
register({
  type: 'HIGH',
  label: 'HIGH',
  category: 'Input / Output',
  inputs: [],
  outputs: ['Q'],
  size: { w: 54, h: 44 },
  evaluate(comp) { comp.out[0] = 1; },
});

register({
  type: 'LOW',
  label: 'LOW',
  category: 'Input / Output',
  inputs: [],
  outputs: ['Q'],
  size: { w: 54, h: 44 },
  evaluate(comp) { comp.out[0] = 0; },
});

// Clock: a periodic source. Output is HIGH for half a period, LOW for
// the other half, driven by the simulator tick counter.
register({
  type: 'CLOCK',
  label: 'Clock',
  category: 'Input / Output',
  inputs: [],
  outputs: ['Q'],
  size: { w: 58, h: 58 },
  defaultProps: () => ({ period: 4 }),
  evaluate(comp, sim) {
    const period = Math.max(2, comp.props.period || 4);
    const half = period / 2;
    const t = sim ? sim.time : 0;
    comp.out[0] = (Math.floor(t / half) % 2) ? 1 : 0;
  },
});
// Bus input: a configurable multi-bit source. props.value is the number
// presented on the bus; the properties panel edits it.
register({
  type: 'INPUT',
  label: 'Bus Input',
  category: 'Input / Output',
  widthProp: 'width',
  width: 4,
  inputs: [],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 66, h: 54 },
  defaultProps: () => ({ width: 4, value: 0 }),
  evaluate(comp) {
    const w = comp.props.width || 4;
    comp.out[0] = numToBits(comp.props.value || 0, w);
  },
});

// Bus output: a multi-bit display. The renderer shows comp.in[0].
register({
  type: 'OUTPUT',
  label: 'Bus Output',
  category: 'Input / Output',
  widthProp: 'width',
  width: 4,
  inputs: [{ name: 'A', width: 'W' }],
  outputs: [],
  size: { w: 66, h: 54 },
  defaultProps: () => ({ width: 4 }),
  evaluate() { /* display only */ },
});
// =========================================================
// Sequential components: D flip-flop, register, counter.
// These are clock-edge triggered. The simulator calls onEdge()
// when the configured clock edge occurs; evaluate() reflects the
// stored state on the outputs. State lives in comp.state so it
// serializes with the circuit.
// =========================================================
import { register } from '../core/registry.js';
import { defaultValue, numToBits, bitsToNum, asBus } from '../core/value.js';

register({
  type: 'DFF',
  label: 'D FF',
  category: 'Sequential',
  inputs: ['D', 'CLK'],
  outputs: ['Q', 'Qn'],
  size: { w: 84, h: 64 },
  sequential: true,
  clockInput: 1,
  edge: 'rising',
  evaluate(comp) {
    comp.out[0] = comp.state.q ? 1 : 0;
    comp.out[1] = comp.state.q ? 0 : 1;
  },
  onEdge(comp) {
    comp.state.q = comp.in[0] ? 1 : 0;
  },
});

register({
  type: 'REGISTER',
  label: 'Register',
  category: 'Sequential',
  widthProp: 'width',
  width: 8,
  inputs: [{ name: 'D', width: 'W' }, { name: 'CLK' }, { name: 'EN' }, { name: 'RST' }],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 92, h: 88 },
  sequential: true,
  clockInput: 1,
  edge: 'rising',
  defaultProps: () => ({ width: 8 }),
  evaluate(comp) {
    const w = comp.props.width || 8;
    comp.out[0] = comp.state.q ? asBus(comp.state.q, w) : defaultValue(w);
  },
  onEdge(comp) {
    const w = comp.props.width || 8;
    if (comp.in[3]) {          // RST (synchronous)
      comp.state.q = new Array(w).fill(0);
    } else if (comp.in[2]) {   // EN
      comp.state.q = asBus(comp.in[0], w);
    }
  },
});

register({
  type: 'COUNTER',
  label: 'Counter',
  category: 'Sequential',
  widthProp: 'width',
  width: 4,
  inputs: [{ name: 'CLK' }, { name: 'EN' }, { name: 'RST' }],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 88, h: 76 },
  sequential: true,
  clockInput: 0,
  edge: 'rising',
  defaultProps: () => ({ width: 4 }),
  evaluate(comp) {
    const w = comp.props.width || 4;
    comp.out[0] = comp.state.q ? asBus(comp.state.q, w) : defaultValue(w);
  },
  onEdge(comp) {
    const w = comp.props.width || 4;
    if (comp.in[2]) {          // RST
      comp.state.q = new Array(w).fill(0);
    } else if (comp.in[1]) {   // EN
      const cur = comp.state.q ? asBus(comp.state.q, w) : new Array(w).fill(0);
      const mask = w >= 31 ? -1 : (1 << w) - 1;
      comp.state.q = numToBits((bitsToNum(cur) + 1) & mask, w);
    }
  },
});
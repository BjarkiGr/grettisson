// =========================================================
// Misc helper components used to build larger designs (like a CPU):
//  - SPLIT:    breaks a bus into individual 1-bit outputs.
//  - IS_ZERO:  asserts 1 when a bus equals zero (zero flag).
// =========================================================
import { register } from '../core/registry.js';
import { asBus, isNonZero } from '../core/value.js';

// SPLIT: one n-bit input A, n one-bit outputs B0..B(n-1) (LSB first).
register({
  type: 'SPLIT',
  label: 'Split',
  category: 'Misc',
  widthProp: 'width',
  width: 4,
  size(comp) {
    const w = (comp.props && comp.props.width) || 4;
    return { w: 54, h: Math.max(48, w * 16 + 18) };
  },
  getPins(props) {
    const w = (props && props.width) || 4;
    const outputs = [];
    for (let i = 0; i < w; i++) outputs.push({ name: 'B' + i, width: 1 });
    return { inputs: [{ name: 'A', width: w }], outputs };
  },
  evaluate(comp) {
    const w = comp.props.width || 4;
    const bits = asBus(comp.in[0], w);
    for (let i = 0; i < w; i++) comp.out[i] = bits[i];
  },
});

// IS_ZERO: outputs 1 when the input bus is zero.
register({
  type: 'IS_ZERO',
  label: 'Zero?',
  category: 'Misc',
  widthProp: 'width',
  width: 8,
  inputs: [{ name: 'A', width: 'W' }],
  outputs: [{ name: 'Z' }],
  size: { w: 56, h: 48 },
  evaluate(comp) {
    comp.out[0] = isNonZero(comp.in[0]) ? 0 : 1;
  },
});
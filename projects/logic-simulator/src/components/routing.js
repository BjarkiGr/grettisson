// =========================================================
// Routing components: multiplexers and decoders.
// =========================================================
import { register } from '../core/registry.js';
import { asBus } from '../core/value.js';

register({
  type: 'MUX2',
  label: 'MUX 2:1',
  category: 'Routing',
  widthProp: 'width',
  width: 4,
  inputs: [{ name: 'I0', width: 'W' }, { name: 'I1', width: 'W' }, { name: 'S' }],
  outputs: [{ name: 'Y', width: 'W' }],
  size: { w: 84, h: 76 },
  evaluate(comp) {
    const w = comp.props.width || 4;
    comp.out[0] = comp.in[2] ? asBus(comp.in[1], w) : asBus(comp.in[0], w);
  },
});

register({
  type: 'MUX4',
  label: 'MUX 4:1',
  category: 'Routing',
  widthProp: 'width',
  width: 4,
  inputs: [
    { name: 'I0', width: 'W' }, { name: 'I1', width: 'W' },
    { name: 'I2', width: 'W' }, { name: 'I3', width: 'W' },
    { name: 'S0' }, { name: 'S1' },
  ],
  outputs: [{ name: 'Y', width: 'W' }],
  size: { w: 88, h: 104 },
  evaluate(comp) {
    const w = comp.props.width || 4;
    const sel = (comp.in[5] ? 2 : 0) | (comp.in[4] ? 1 : 0);
    comp.out[0] = asBus(comp.in[sel], w);
  },
});

register({
  type: 'DEC2',
  label: 'Decoder 2:4',
  category: 'Routing',
  inputs: [{ name: 'E' }, { name: 'A' }, { name: 'B' }],
  outputs: [{ name: 'D0' }, { name: 'D1' }, { name: 'D2' }, { name: 'D3' }],
  size: { w: 84, h: 100 },
  evaluate(comp) {
    const en = comp.in[0] ? 1 : 0;
    const n = (comp.in[1] ? 1 : 0) | (comp.in[2] ? 2 : 0);
    for (let i = 0; i < 4; i++) comp.out[i] = en && i === n ? 1 : 0;
  },
});

register({
  type: 'DEC3',
  label: 'Decoder 3:8',
  category: 'Routing',
  inputs: [{ name: 'E' }, { name: 'A' }, { name: 'B' }, { name: 'C' }],
  outputs: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'],
  size: { w: 88, h: 152 },
  evaluate(comp) {
    const en = comp.in[0] ? 1 : 0;
    const n = (comp.in[1] ? 1 : 0) | (comp.in[2] ? 2 : 0) | (comp.in[3] ? 4 : 0);
    for (let i = 0; i < 8; i++) comp.out[i] = en && i === n ? 1 : 0;
  },
});
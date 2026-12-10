// =========================================================
// Memory components: RAM (synchronous write, async read) and
// ROM (read-only, contents from props.data). Address and data
// widths are configurable props.
// =========================================================
import { register } from '../core/registry.js';
import { asBus, bitsToNum, numToBits, defaultValue } from '../core/value.js';

function ensureMem(comp) {
  const w = comp.props.width || 8;
  const aw = comp.props.addrWidth || 6;
  const depth = 1 << aw;
  const mem = comp.state.mem;
  if (!Array.isArray(mem) || mem.length !== depth || !Array.isArray(mem[0]) || mem[0].length !== w) {
    const fresh = new Array(depth);
    for (let i = 0; i < depth; i++) fresh[i] = new Array(w).fill(0);
    comp.state.mem = fresh;
    return fresh;
  }
  return mem;
}

register({
  type: 'RAM',
  label: 'RAM',
  category: 'Memory',
  widthProp: 'width',
  width: 8,
  addrProp: 'addrWidth',
  addrWidth: 6,
  inputs: [
    { name: 'D', width: 'W' },
    { name: 'A', width: 'AW' },
    { name: 'WE' },
    { name: 'CLK' },
    { name: 'OE' },
  ],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 92, h: 104 },
  sequential: true,
  clockInput: 3,
  edge: 'rising',
  defaultProps: () => ({ width: 8, addrWidth: 6 }),
  evaluate(comp) {
    const w = comp.props.width || 8;
    const aw = comp.props.addrWidth || 6;
    const mem = ensureMem(comp);
    const addr = bitsToNum(asBus(comp.in[1], aw));
    const oe = comp.in[4] ? 1 : 0;
    const cell = mem[addr] || new Array(w).fill(0);
    comp.out[0] = oe ? asBus(cell, w) : defaultValue(w);
  },
  onEdge(comp) {
    const w = comp.props.width || 8;
    const aw = comp.props.addrWidth || 6;
    const mem = ensureMem(comp);
    if (comp.in[2]) { // WE
      const addr = bitsToNum(asBus(comp.in[1], aw));
      mem[addr] = asBus(comp.in[0], w);
    }
  },
});

register({
  type: 'ROM',
  label: 'ROM',
  category: 'Memory',
  widthProp: 'width',
  width: 8,
  addrProp: 'addrWidth',
  addrWidth: 6,
  inputs: [{ name: 'A', width: 'AW' }, { name: 'OE' }],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 88, h: 76 },
  defaultProps: () => ({ width: 8, addrWidth: 6, data: [] }),
  evaluate(comp) {
    const w = comp.props.width || 8;
    const aw = comp.props.addrWidth || 6;
    const data = Array.isArray(comp.props.data) ? comp.props.data : [];
    const addr = bitsToNum(asBus(comp.in[0], aw));
    const oe = comp.in[1] ? 1 : 0;
    const val = addr < data.length ? (data[addr] || 0) : 0;
    comp.out[0] = oe ? numToBits(val, w) : defaultValue(w);
  },
});
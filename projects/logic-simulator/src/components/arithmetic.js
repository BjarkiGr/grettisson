// =========================================================
// Arithmetic components: half/full adders, an n-bit ripple-carry
// adder, and a simple ALU. The n-bit adder and ALU use the bus
// arithmetic helpers, so they are real multi-bit components.
// =========================================================
import { register } from '../core/registry.js';
import {
  busAdd, busAnd, busOr, busXor, busNot,
  bitsToNum, asBus, isNonZero,
} from '../core/value.js';

register({
  type: 'HALF_ADDER',
  label: 'Half Adder',
  category: 'Arithmetic',
  inputs: ['A', 'B'],
  outputs: ['Sum', 'Carry'],
  size: { w: 88, h: 56 },
  evaluate(comp) {
    const a = comp.in[0] ? 1 : 0;
    const b = comp.in[1] ? 1 : 0;
    comp.out[0] = a ^ b;
    comp.out[1] = a & b;
  },
});

register({
  type: 'FULL_ADDER',
  label: 'Full Adder',
  category: 'Arithmetic',
  inputs: ['A', 'B', 'Cin'],
  outputs: ['Sum', 'Cout'],
  size: { w: 88, h: 68 },
  evaluate(comp) {
    const a = comp.in[0] ? 1 : 0;
    const b = comp.in[1] ? 1 : 0;
    const cin = comp.in[2] ? 1 : 0;
    comp.out[0] = a ^ b ^ cin;
    comp.out[1] = (a & b) | (cin & (a ^ b));
  },
});

register({
  type: 'ADDER',
  label: 'Adder',
  category: 'Arithmetic',
  widthProp: 'width',
  width: 8,
  inputs: [{ name: 'A', width: 'W' }, { name: 'B', width: 'W' }, { name: 'Cin' }],
  outputs: [{ name: 'Sum', width: 'W' }, { name: 'Cout' }],
  size: { w: 92, h: 76 },
  evaluate(comp) {
    const w = comp.props.width || 8;
    const r = busAdd(asBus(comp.in[0], w), asBus(comp.in[1], w), comp.in[2] ? 1 : 0);
    comp.out[0] = r.sum;
    comp.out[1] = r.cout;
  },
});

// ALU: 3-bit opcode selects the operation.
//   0 ADD | 1 SUB | 2 AND | 3 OR | 4 XOR | 5 NOT A | 6 SHL | 7 SHR
// Outputs: Y (result), Z (1 when Y == 0), Cout (carry / no-borrow).
register({
  type: 'ALU',
  label: 'ALU',
  category: 'Arithmetic',
  widthProp: 'width',
  width: 8,
  inputs: [{ name: 'A', width: 'W' }, { name: 'B', width: 'W' }, { name: 'OP', width: 3 }],
  outputs: [{ name: 'Y', width: 'W' }, { name: 'Z' }, { name: 'Cout' }],
  size: { w: 96, h: 88 },
  evaluate(comp) {
    const w = comp.props.width || 8;
    const a = asBus(comp.in[0], w);
    const b = asBus(comp.in[1], w);
    const op = bitsToNum(asBus(comp.in[2], 3));
    let y = new Array(w).fill(0);
    let cout = 0;
    switch (op) {
      case 0: { const r = busAdd(a, b); y = r.sum; cout = r.cout; break; }
      case 1: { const r = busAdd(a, busNot(b), 1); y = r.sum; cout = r.cout; break; }
      case 2: y = busAnd(a, b); break;
      case 3: y = busOr(a, b); break;
      case 4: y = busXor(a, b); break;
      case 5: y = busNot(a); break;
      case 6: { y = new Array(w).fill(0); for (let i = 0; i < w - 1; i++) y[i + 1] = a[i]; cout = a[w - 1] ? 1 : 0; break; }
      case 7: { y = new Array(w).fill(0); for (let i = w - 1; i > 0; i--) y[i - 1] = a[i]; cout = a[0] ? 1 : 0; break; }
      default: y = new Array(w).fill(0);
    }
    comp.out[0] = y;
    comp.out[1] = isNonZero(y) ? 0 : 1;
    comp.out[2] = cout;
  },
});
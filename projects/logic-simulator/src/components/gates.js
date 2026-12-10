// =========================================================
// Basic logic gates. Each definition is metadata + an evaluate()
// that reads comp.in and writes comp.out. Phase 1 gates are 1-bit.
// =========================================================
import { register } from '../core/registry.js';

const bit = (v) => (v ? 1 : 0);

function gate(type, label, inputs, fn, size) {
  register({
    type,
    label,
    category: 'Logic Gates',
    inputs,
    outputs: ['Y'],
    size: size || { w: 84, h: 56 },
    evaluate(comp) {
      comp.out[0] = bit(fn(comp.in));
    },
  });
}

gate('AND', 'AND', ['A', 'B'], (i) => bit(i[0]) & bit(i[1]));
gate('OR', 'OR', ['A', 'B'], (i) => bit(i[0]) | bit(i[1]));
gate('NOT', 'NOT', ['A'], (i) => bit(i[0]) ^ 1, { w: 64, h: 48 });
gate('NAND', 'NAND', ['A', 'B'], (i) => (bit(i[0]) & bit(i[1])) ^ 1);
gate('NOR', 'NOR', ['A', 'B'], (i) => (bit(i[0]) | bit(i[1])) ^ 1);
gate('XOR', 'XOR', ['A', 'B'], (i) => bit(i[0]) ^ bit(i[1]));
gate('XNOR', 'XNOR', ['A', 'B'], (i) => (bit(i[0]) ^ bit(i[1])) ^ 1);
// =========================================================
// Signal value helpers.
// A value is either a single bit (0 / 1) or a bus: an array of bits
// with the LSB at index 0. Arithmetic helpers work on buses so
// adders / ALU / memory can be built as real components.
// Pure logic - no DOM, no globals - so Node can unit-test it.
// =========================================================

export const LOW = 0;
export const HIGH = 1;

// Normalize to a canonical value: 0/1 for a bit, number[] for a bus.
export function norm(v) {
  if (Array.isArray(v)) return v.map((b) => (b ? 1 : 0));
  return v ? 1 : 0;
}

// Structural equality for a bit or a bit-array.
export function eq(a, b) {
  const aArr = Array.isArray(a);
  const bArr = Array.isArray(b);
  if (aArr || bArr) {
    if (!aArr || !bArr || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  return (a ? 1 : 0) === (b ? 1 : 0);
}

// True only for a single-bit HIGH.
export function isHigh(v) {
  return !Array.isArray(v) && v === 1;
}

// True for a single bit that is 1, or a bus with any bit set.
export function isNonZero(v) {
  if (Array.isArray(v)) return v.some((b) => b);
  return v === 1;
}

// Display string: bit -> "0"/"1"; bus -> binary, MSB first.
export function format(v) {
  if (Array.isArray(v)) return v.slice().reverse().map((b) => (b ? '1' : '0')).join('');
  return v ? '1' : '0';
}

// Hex display for a bus (MSB first), or the bit for a single bit.
export function formatHex(v) {
  if (!Array.isArray(v)) return v ? '1' : '0';
  const n = bitsToNum(v);
  const digits = Math.ceil(v.length / 4);
  return n.toString(16).toUpperCase().padStart(digits, '0');
}

// Numeric value of a single bit (NaN for a bus).
export function toNumber(v) {
  return Array.isArray(v) ? NaN : (v ? 1 : 0);
}

// Default value for a pin of the given width.
export function defaultValue(width = 1) {
  return width > 1 ? new Array(width).fill(0) : 0;
}

// ---- bus arithmetic (LSB at index 0) ----

// Bit array -> unsigned integer. Works for any width (no << overflow).
export function bitsToNum(bits) {
  let n = 0;
  for (let i = bits.length - 1; i >= 0; i--) n = n * 2 + (bits[i] ? 1 : 0);
  return n;
}

// Unsigned integer -> bit array of the given width (LSB first, truncated).
export function numToBits(n, width) {
  const bits = new Array(width).fill(0);
  let x = n;
  for (let i = 0; i < width && x > 0; i++) {
    bits[i] = x & 1;
    x = Math.floor(x / 2);
  }
  return bits;
}

// Ripple-carry add of two buses. Returns { sum, cout }.
export function busAdd(a, b, cin = 0) {
  const width = Math.max(a.length, b.length);
  const sum = new Array(width).fill(0);
  let carry = cin ? 1 : 0;
  for (let i = 0; i < width; i++) {
    const ai = a[i] ? 1 : 0;
    const bi = b[i] ? 1 : 0;
    sum[i] = ai ^ bi ^ carry;
    carry = (ai & bi) | (ai & carry) | (bi & carry);
  }
  return { sum, cout: carry };
}

export function busNot(a) {
  return a.map((b) => (b ? 0 : 1));
}

function elementwise(a, b, fn) {
  const width = Math.max(a.length, b.length);
  const out = new Array(width).fill(0);
  for (let i = 0; i < width; i++) out[i] = fn(a[i] ? 1 : 0, b[i] ? 1 : 0);
  return out;
}

export function busAnd(a, b) { return elementwise(a, b, (x, y) => x & y); }
export function busOr(a, b) { return elementwise(a, b, (x, y) => x | y); }
export function busXor(a, b) { return elementwise(a, b, (x, y) => x ^ y); }

// Two's-complement negate of a bus (invert + 1).
export function busNegate(a) {
  const inverted = busNot(a);
  const { sum } = busAdd(inverted, new Array(a.length).fill(0), 1);
  return sum;
}
// Coerce any value to a bus of the given width (LSB first). Handles
// width mismatches gracefully so components stay robust when buses of
// different sizes meet.
export function asBus(v, width) {
  if (Array.isArray(v)) {
    const out = new Array(width).fill(0);
    for (let i = 0; i < Math.min(width, v.length); i++) out[i] = v[i] ? 1 : 0;
    return out;
  }
  return numToBits(v ? 1 : 0, width);
}
export function binaryValue(bits) {
  return bits.reduce((sum, bit, index) => sum + (bit ? 2 ** (bits.length - 1 - index) : 0), 0);
}

export function splitWork(total, workers) {
  const n = Math.max(1, workers | 0);
  const base = Math.floor(total / n);
  const extra = total % n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

export function add(a, b) {
  return (a | 0) + (b | 0);
}

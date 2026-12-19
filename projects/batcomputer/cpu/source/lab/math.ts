export function sumRange(start: number, end: number): number {
  let s = 0;
  for (let i = start; i <= end; i++) s += i;
  return s;
}

export function splitRange(start: number, end: number, parts: number): Array<{ start: number; end: number }> {
  const n = Math.max(0, end - start + 1);
  const p = Math.max(1, Math.min(parts, Math.max(1, n)));
  const out: Array<{ start: number; end: number }> = [];
  let cursor = start;
  for (let i = 0; i < p; i++) {
    const size = Math.floor(n / p) + (i < n % p ? 1 : 0);
    if (size <= 0) break;
    out.push({ start: cursor, end: cursor + size - 1 });
    cursor += size;
  }
  return out;
}

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

export function primesIn(start: number, end: number): number[] {
  const out: number[] = [];
  for (let n = start; n <= end; n++) if (isPrime(n)) out.push(n);
  return out;
}

export function fibSequence(terms: number): number[] {
  const n = Math.max(1, Math.min(24, terms | 0));
  const out: number[] = [];
  let a = 0;
  let b = 1;
  for (let i = 0; i < n; i++) {
    out.push(a);
    const next = a + b;
    a = b;
    b = next;
  }
  return out;
}

export function multiply(a: number[][], b: number[][]): number[][] {
  const rows = a.length;
  const inner = b.length;
  const cols = b[0]?.length ?? 0;
  const out = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      let s = 0;
      for (let k = 0; k < inner; k++) s += a[i][k] * b[k][j];
      out[i][j] = s;
    }
  }
  return out;
}

export const EXAMPLE_A = [
  [1, 2, 3],
  [4, 5, 6]
];

export const EXAMPLE_B = [
  [7, 8],
  [9, 10],
  [11, 12]
];

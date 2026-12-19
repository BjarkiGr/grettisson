export function hex(n, width = 2) {
  return (n >>> 0).toString(16).toUpperCase().padStart(width, '0');
}

export function bin(n, width = 8) {
  return (n >>> 0).toString(2).padStart(width, '0');
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

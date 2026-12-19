/** Educational GPU models. All timings are simulated teaching values. */

export function addArrays(a, b) {
  if (a.length !== b.length) throw new Error('Array lengths must match');
  return a.map((value, i) => value + b[i]);
}

export function makeArrays(n, seed = 3) {
  let x = seed;
  const next = () => {
    x = (x * 1103515245 + 12345) >>> 0;
    return x % 97;
  };
  return {
    a: Array.from({ length: n }, next),
    b: Array.from({ length: n }, next)
  };
}

export function cpuSchedule(n) {
  return Array.from({ length: n }, (_, i) => ({ i, group: 0, start: i, end: i + 1 }));
}

export function gpuSchedule(n, parallelism) {
  const width = Math.max(1, parallelism);
  return Array.from({ length: n }, (_, i) => {
    const wave = Math.floor(i / width);
    return { i, group: i % width, start: wave, end: wave + 1 };
  });
}

export function compareAdd(n, parallelism) {
  const { a, b } = makeArrays(n);
  const result = addArrays(a, b);
  const cpuSteps = n;
  const gpuSteps = Math.ceil(n / Math.max(1, parallelism));
  return { a, b, result, cpuSteps, gpuSteps, cpu: cpuSchedule(n), gpu: gpuSchedule(n, parallelism) };
}

export function matmul(A, B) {
  const rows = A.length;
  const inner = B.length;
  const cols = B[0].length;
  const C = Array.from({ length: rows }, () => Array(cols).fill(0));
  const steps = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      let sum = 0;
      for (let k = 0; k < inner; k++) {
        sum += A[i][k] * B[k][j];
        steps.push({ i, j, k, product: A[i][k] * B[k][j], sum, group: (i * cols + j) });
      }
      C[i][j] = sum;
    }
  }
  return { C, steps };
}

export function rasterize(triangles, width, height) {
  const pixels = Array.from({ length: height }, () => Array(width).fill(0));
  const shaded = [];
  for (const tri of triangles) {
    const minX = Math.max(0, Math.floor(Math.min(tri[0].x, tri[1].x, tri[2].x)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(tri[0].x, tri[1].x, tri[2].x)));
    const minY = Math.max(0, Math.floor(Math.min(tri[0].y, tri[1].y, tri[2].y)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(tri[0].y, tri[1].y, tri[2].y)));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (inside(tri, x + 0.5, y + 0.5)) {
          pixels[y][x] = tri.color;
          shaded.push({ x, y, color: tri.color });
        }
      }
    }
  }
  return { pixels, shaded };
}

function edge(a, b, x, y) {
  return (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x);
}

function inside(tri, x, y) {
  const w0 = edge(tri[1], tri[2], x, y);
  const w1 = edge(tri[2], tri[0], x, y);
  const w2 = edge(tri[0], tri[1], x, y);
  return (w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0);
}

export function makeScene(count, width, height) {
  const triangles = [];
  for (let i = 0; i < count; i++) {
    const cx = ((i * 37) % (width - 8)) + 4;
    const cy = ((i * 53) % (height - 8)) + 4;
    const s = 4 + (i % 5);
    triangles.push(Object.assign([
      { x: cx, y: cy - s },
      { x: cx - s, y: cy + s },
      { x: cx + s, y: cy + s }
    ], { color: 1 + (i % 5) }));
  }
  return triangles;
}

export function workloadCost({ resolution, objects, texture, shading, units }) {
  const pixels = resolution * resolution;
  const work = pixels * (0.4 + objects * 0.08) * (1 + texture * 0.35) * (1 + shading * 0.5);
  const time = work / Math.max(1, units);
  return { pixels, work: Math.round(work), time: Math.round(time), note: 'Simulated educational workload, not a hardware benchmark.' };
}

export const GPU_PARTS = [
  { id: 'sm', name: 'Streaming multiprocessors', blurb: 'A simplified modern GPU groups many small cores into multiprocessors. Real products differ.' },
  { id: 'cores', name: 'Processing cores', blurb: 'Each core handles a small piece of a large parallel job.' },
  { id: 'warp', name: 'Warp / wavefront', blurb: 'Threads are scheduled in groups. NVIDIA uses the word warp; AMD often says wavefront.' },
  { id: 'reg', name: 'Registers', blurb: 'Private fast storage for the threads running on a multiprocessor.' },
  { id: 'shared', name: 'Shared memory', blurb: 'A scratchpad that threads in a block can use to exchange data.' },
  { id: 'cache', name: 'Cache', blurb: 'Keeps recently used data closer than VRAM.' },
  { id: 'mc', name: 'Memory controllers', blurb: 'Move data between the GPU and VRAM.' },
  { id: 'vram', name: 'VRAM', blurb: 'The GPU’s dedicated high-bandwidth memory.' }
];

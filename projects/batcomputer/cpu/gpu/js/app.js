import { mountChrome } from '../../shared/js/chrome.js';
import { GPU_PARTS, compareAdd, makeScene, rasterize, matmul, workloadCost } from './engine.js';

mountChrome('gpu');

const die = document.getElementById('gpu-die');
const ctx = die.getContext('2d');
const blocks = [
  { id: 'sm', x: 30, y: 30, w: 300, h: 220 },
  { id: 'cores', x: 50, y: 70, w: 120, h: 70 },
  { id: 'warp', x: 180, y: 70, w: 120, h: 70 },
  { id: 'reg', x: 50, y: 155, w: 80, h: 70 },
  { id: 'shared', x: 140, y: 155, w: 80, h: 70 },
  { id: 'cache', x: 230, y: 155, w: 80, h: 70 },
  { id: 'mc', x: 360, y: 80, w: 140, h: 80 },
  { id: 'vram', x: 360, y: 190, w: 300, h: 160 }
];

function drawDie(active) {
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, die.width, die.height);
  for (const block of blocks) {
    const part = GPU_PARTS.find((item) => item.id === block.id);
    ctx.fillStyle = block.id === active ? '#24343c' : '#171b22';
    ctx.strokeStyle = block.id === active ? '#7ad7f0' : '#3a4352';
    ctx.lineWidth = 2;
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.strokeRect(block.x, block.y, block.w, block.h);
    ctx.fillStyle = '#f5f5f7';
    ctx.font = '14px IBM Plex Sans';
    ctx.fillText(part.name, block.x + 10, block.y + 24);
  }
}
drawDie();
die.addEventListener('click', (event) => {
  const rect = die.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (die.width / rect.width);
  const y = (event.clientY - rect.top) * (die.height / rect.height);
  const hit = [...blocks].reverse().find((block) => x >= block.x && x <= block.x + block.w && y >= block.y && y <= block.y + block.h);
  if (!hit) return;
  const part = GPU_PARTS.find((item) => item.id === hit.id);
  document.getElementById('part-name').textContent = part.name;
  document.getElementById('part-blurb').textContent = part.blurb;
  drawDie(hit.id);
});

document.getElementById('add-run').addEventListener('click', () => {
  const n = Number(document.getElementById('add-n').value);
  const p = Number(document.getElementById('add-p').value);
  const result = compareAdd(n, p);
  document.getElementById('add-note').textContent = `Actual sums computed for ${n} pairs. First result ${result.a[0]} + ${result.b[0]} = ${result.result[0]}. CPU-style steps: ${result.cpuSteps}. GPU-style waves: ${result.gpuSteps}. These step counts are the educational schedule, not measured hardware time.`;
  const view = document.getElementById('add-view');
  const g = view.getContext('2d');
  g.fillStyle = '#0c0f14';
  g.fillRect(0, 0, view.width, view.height);
  result.result.slice(0, 64).forEach((value, i) => {
    g.fillStyle = `rgba(122, 215, 240, ${0.25 + (value % 97) / 140})`;
    g.fillRect(8 + (i % 32) * 22, 20 + Math.floor(i / 32) * 60, 18, 40);
  });
});

document.getElementById('draw-run').addEventListener('click', () => {
  const canvas = document.getElementById('fb');
  const n = Number(document.getElementById('obj-n').value);
  const scene = makeScene(n, canvas.width, canvas.height);
  const frame = rasterize(scene, canvas.width, canvas.height);
  const g = canvas.getContext('2d');
  const image = g.createImageData(canvas.width, canvas.height);
  const colors = [[0, 0, 0], [122, 215, 240], [255, 176, 32], [143, 223, 176], [255, 139, 122], [210, 194, 255]];
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const [r, gc, b] = colors[frame.pixels[y][x]] || colors[0];
      const i = (y * canvas.width + x) * 4;
      image.data[i] = r; image.data[i + 1] = gc; image.data[i + 2] = b; image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  document.getElementById('draw-note').textContent = `${n} triangles assembled. Rasterisation produced ${frame.shaded.length} covered pixel samples in the framebuffer.`;
});

document.getElementById('mat-run').addEventListener('click', () => {
  const A = [[1, 2, 3], [4, 5, 6]];
  const B = [[7, 8], [9, 10], [11, 12]];
  const { C, steps } = matmul(A, B);
  document.getElementById('mat-out').textContent = `C = ${JSON.stringify(C)}\n` + steps.map((step) => `group ${step.group}: C[${step.i},${step.j}] += ${step.product} → ${step.sum}`).join('\n');
});

document.getElementById('set-run').addEventListener('click', () => {
  const cost = workloadCost({
    resolution: Number(document.getElementById('set-res').value),
    objects: Number(document.getElementById('set-obj').value),
    texture: Number(document.getElementById('set-tex').value),
    shading: Number(document.getElementById('set-sh').value),
    units: Number(document.getElementById('set-units').value)
  });
  document.getElementById('set-note').textContent = `${cost.pixels} pixels, simulated work ${cost.work}, simulated time ${cost.time}. ${cost.note}`;
});

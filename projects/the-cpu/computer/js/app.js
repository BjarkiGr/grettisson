import { mountChrome } from '../../shared/js/chrome.js';
import { COMPONENTS, SCENARIOS, componentById } from './engine.js';

mountChrome('computer');

const layout = {
  cpu: [80, 80, 140, 90],
  gpu: [250, 80, 140, 90],
  ram: [420, 80, 100, 90],
  ssd: [540, 80, 120, 90],
  board: [80, 200, 580, 50],
  psu: [80, 280, 120, 80],
  cool: [220, 280, 120, 80],
  net: [360, 280, 140, 80],
  usb: [520, 280, 140, 80]
};

const canvas = document.getElementById('pc');
const ctx = canvas.getContext('2d');
let active = [];
let scene = SCENARIOS.boot;
let step = -1;

function draw() {
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const part of COMPONENTS) {
    const [x, y, w, h] = layout[part.id];
    const on = active.includes(part.id);
    ctx.fillStyle = on ? '#24343c' : '#171b22';
    ctx.strokeStyle = on ? '#ffb020' : '#3a4352';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#f5f5f7';
    ctx.font = '14px IBM Plex Sans';
    ctx.fillText(part.name, x + 10, y + 28);
  }
}

function show(id) {
  const part = componentById(id);
  document.getElementById('part-name').textContent = part.name;
  document.getElementById('part-body').textContent = `${part.does} Why it is needed: ${part.needs} Communication: ${part.talks} When active: ${part.active} If missing: ${part.missing}`;
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (canvas.width / rect.width);
  const y = (event.clientY - rect.top) * (canvas.height / rect.height);
  const hit = COMPONENTS.find((part) => {
    const [px, py, w, h] = layout[part.id];
    return x >= px && x <= px + w && y >= py && y <= py + h;
  });
  if (hit) show(hit.id);
});

function renderScene() {
  document.getElementById('timeline').innerHTML = scene.map((item, i) => `
    <div class="step ${i === step ? 'active' : ''}"><strong>${item.title}</strong><p class="note">${item.detail}</p></div>
  `).join('');
  active = step >= 0 ? scene[step].parts : [];
  draw();
}

document.querySelectorAll('[data-scene]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene = SCENARIOS[btn.dataset.scene];
    step = 0;
    renderScene();
  });
});
document.getElementById('next').addEventListener('click', () => { step = Math.min(scene.length - 1, step + 1); renderScene(); });
document.getElementById('prev').addEventListener('click', () => { step = Math.max(0, step - 1); renderScene(); });
document.getElementById('reset').addEventListener('click', () => { step = -1; renderScene(); });
show('cpu');
renderScene();

import { createCpu, hex, opName, snapshot, stepCpu, DEMO } from './sim.js';
import { MODULES, describe } from './parts.js';
import { BOARD, drawScene } from './draw.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const hits = [];

let cpu = createCpu();
let path = [];
let hoverId = null;
let playing = false;
let timer = 0;

const els = {
  crumbs: document.getElementById('crumbs'),
  title: document.getElementById('part-title'),
  role: document.getElementById('part-role'),
  live: document.getElementById('live'),
  regs: document.getElementById('regs'),
  program: document.getElementById('program'),
  play: document.getElementById('btn-play'),
  back: document.getElementById('btn-back'),
  speed: document.getElementById('speed')
};

function currentSnap() {
  return snapshot(cpu);
}

function viewNow() {
  return describe(path, currentSnap());
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  draw();
}

function fit() {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / BOARD.w, rect.height / BOARD.h);
  const ox = (rect.width - BOARD.w * scale) / 2;
  const oy = (rect.height - BOARD.h * scale) / 2;
  return { scale, ox, oy, dpr: Math.min(window.devicePixelRatio || 1, 2) };
}

function draw() {
  const snap = currentSnap();
  const view = describe(path, snap);
  const { scale, ox, oy, dpr } = fit();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#5a3b28';
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawScene(ctx, view, snap, hoverId, hits);
  ctx.restore();
  paintChrome(view, snap);
}

function paintChrome(view, snap) {
  els.title.textContent = view.title;
  els.role.textContent = view.role;
  els.live.textContent = view.live || snap.explain;
  els.back.hidden = path.length === 0;
  els.play.textContent = playing ? 'Pause' : 'Play';

  const crumbs = [{ label: 'Board', path: [] }];
  path.forEach((id, i) => {
    const slice = path.slice(0, i + 1);
    const partial = describe(slice, snap);
    crumbs.push({ label: partial.title, path: slice });
  });
  els.crumbs.replaceChildren();
  crumbs.forEach((c, i) => {
    if (i) els.crumbs.append(document.createTextNode(' / '));
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.label;
    b.addEventListener('click', () => {
      path = c.path.slice();
      draw();
    });
    els.crumbs.append(b);
  });

  const rows = [
    ['PC', `${snap.pc}`],
    ['MAR', `${snap.mar}`],
    ['IR', `${snap.ir}  0x${hex(snap.ir)} ${snap.cycles ? opName(snap.op) : ''}`],
    ['A', `${snap.a}  0x${hex(snap.a)}`],
    ['B', `${snap.b}  0x${hex(snap.b)}`],
    ['OUT', `${snap.out}  0x${hex(snap.out)}`],
    ['BUS', snap.busFrom ? `${snap.bus} from ${snap.busFrom}` : 'idle'],
    ['FLAGS', `${snap.zero ? 'Z' : '–'} ${snap.carry ? 'C' : '–'}`]
  ];
  els.regs.replaceChildren();
  for (const [k, v] of rows) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<dt>${k}</dt><dd>${v}</dd>`;
    els.regs.append(wrap);
  }

  els.program.replaceChildren();
  DEMO.forEach((word, addr) => {
    const li = document.createElement('li');
    const op = (word >> 4) & 0xf;
    const arg = word & 0xf;
    const name = opName(op);
    const text = addr >= 14 ? `data ${word}` : `${name}${needs(op) ? ' ' + arg : ''}`;
    li.textContent = `${addr.toString(16).toUpperCase()}  ${text}`;
    if (addr === snap.pc || addr === snap.mar) li.className = 'here';
    els.program.append(li);
  });
}

function needs(op) {
  return [1, 2, 3, 4, 5, 6, 7, 8].includes(op);
}

function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  const { scale, ox, oy } = fit();
  return {
    x: (ev.clientX - rect.left - ox) / scale,
    y: (ev.clientY - rect.top - oy) / scale
  };
}

function hitAt(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && y >= h.y && x <= h.x + h.w && y <= h.y + h.h) return h;
  }
  return null;
}

canvas.addEventListener('pointermove', (ev) => {
  const p = canvasPoint(ev);
  const hit = hitAt(p.x, p.y);
  const id = hit ? hit.id : null;
  if (id !== hoverId) {
    hoverId = id;
    canvas.style.cursor = id ? 'pointer' : 'default';
    draw();
  }
});

canvas.addEventListener('click', (ev) => {
  const view = viewNow();
  if (view.level === 'transistors') return;
  const p = canvasPoint(ev);
  const hit = hitAt(p.x, p.y);
  if (!hit) return;
  path = path.concat(hit.id);
  hoverId = null;
  draw();
});

function stepOnce() {
  stepCpu(cpu);
  draw();
}

function setPlaying(on) {
  playing = on;
  clearInterval(timer);
  if (playing) timer = setInterval(stepOnce, Number(els.speed.value));
  draw();
}

document.getElementById('btn-play').addEventListener('click', () => setPlaying(!playing));
document.getElementById('btn-step').addEventListener('click', () => {
  setPlaying(false);
  stepOnce();
});
document.getElementById('btn-reset').addEventListener('click', () => {
  setPlaying(false);
  cpu = createCpu();
  draw();
});
document.getElementById('btn-back').addEventListener('click', goBack);
els.speed.addEventListener('change', () => {
  if (playing) setPlaying(true);
});

function goBack() {
  if (!path.length) return;
  path = path.slice(0, -1);
  draw();
}

window.addEventListener('keydown', (ev) => {
  if (ev.key === ' ') {
    ev.preventDefault();
    setPlaying(!playing);
  } else if (ev.key === '.') {
    setPlaying(false);
    stepOnce();
  } else if (ev.key === 'Escape') {
    goBack();
  } else if (ev.key === 'r' || ev.key === 'R') {
    setPlaying(false);
    cpu = createCpu();
    draw();
  }
});

window.addEventListener('resize', resize);
resize();

void MODULES;

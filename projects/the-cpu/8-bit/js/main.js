import { bin, createCpu, hex, loadInput, opName, snapshot, stepCpu } from './sim.js';
import { MODULES, describe } from './parts.js';
import { BOARD, drawScene } from './draw.js';
import { PROGRAMS, assemble } from './programs.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const hits = [];

let loaded = assemble(PROGRAMS.add.source);
let cpu = createCpu(loaded.bytes);
let listing = loaded.listing;
let path = [];
let hoverId = null;
let playing = false;
let timer = 0;
let inspect = null;

const els = {
  crumbs: document.getElementById('crumbs'),
  title: document.getElementById('part-title'),
  role: document.getElementById('part-role'),
  live: document.getElementById('live'),
  regs: document.getElementById('regs'),
  program: document.getElementById('program'),
  play: document.getElementById('btn-play'),
  back: document.getElementById('btn-back'),
  speed: document.getElementById('speed'),
  source: document.getElementById('asm'),
  blurb: document.getElementById('program-blurb'),
  timeline: document.getElementById('timeline'),
  ram: document.getElementById('ram-grid'),
  inspect: document.getElementById('inspect'),
  switches: document.getElementById('switches'),
  error: document.getElementById('asm-error')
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

function fmt(n, width = 8) {
  return `${bin(n, width)}  ${n & ((1 << width) - 1)}  0x${hex(n, width > 4 ? 2 : 1)}`;
}

function paintChrome(view, snap) {
  els.title.textContent = view.title;
  els.role.textContent = view.role;
  els.live.textContent = view.live || snap.explain;
  els.back.hidden = path.length === 0;
  els.play.textContent = playing ? 'Pause' : 'Run';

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
    ['PC', fmt(snap.pc)],
    ['MAR', fmt(snap.mar)],
    ['MDR', fmt(snap.mdr)],
    ['IR', `${fmt(snap.ir)} ${snap.cycles ? opName(snap.op) : ''}`],
    ['A', fmt(snap.a)],
    ['B', fmt(snap.b)],
    ['OUT', fmt(snap.out)],
    ['IN', fmt(snap.input)],
    ['ADDR', fmt(snap.addrBus)],
    ['BUS', snap.busFrom ? `${bin(snap.bus)} from ${snap.busFrom}` : 'idle'],
    ['FLAGS', `Z ${snap.zero ? 1 : 0}  C ${snap.carry ? 1 : 0}`]
  ];
  els.regs.replaceChildren();
  for (const [k, v] of rows) {
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'reg';
    wrap.innerHTML = `<dt>${k}</dt><dd>${v}</dd>`;
    wrap.addEventListener('click', () => {
      inspect = k;
      paintInspect(snap);
    });
    els.regs.append(wrap);
  }

  els.program.replaceChildren();
  listing.forEach((item) => {
    const li = document.createElement('li');
    li.textContent = `${hex(item.addr)}  ${item.text}`;
    if (item.addr === snap.pc || item.addr === snap.mar) li.className = 'here';
    els.program.append(li);
  });

  const phases = ['fetch', 'decode', 'execute', 'store'];
  els.timeline.replaceChildren();
  phases.forEach((phase) => {
    const el = document.createElement('span');
    el.textContent = phase;
    if (snap.phase === phase || (snap.phase === 'halt' && phase === 'store')) el.className = 'on';
    els.timeline.append(el);
  });

  els.ram.replaceChildren();
  for (let addr = 0; addr < 64; addr++) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.textContent = `${hex(addr)}:${hex(snap.ram[addr])}`;
    if (addr === snap.mar) cell.className = 'hot';
    cell.addEventListener('click', () => {
      inspect = `RAM ${addr}`;
      els.inspect.textContent = `RAM[${addr}] holds ${fmt(snap.ram[addr])}. ${snap.history.ram || 'No write recorded yet.'}`;
    });
    els.ram.append(cell);
  }
  paintInspect(snap);
}

function paintInspect(snap) {
  if (!inspect) {
    els.inspect.textContent = 'Click a register or a RAM cell to inspect it.';
    return;
  }
  const map = { PC: snap.pc, MAR: snap.mar, MDR: snap.mdr, IR: snap.ir, A: snap.a, B: snap.b, OUT: snap.out, IN: snap.input, ADDR: snap.addrBus, BUS: snap.bus };
  if (inspect.startsWith('RAM')) return;
  const value = map[inspect] ?? 0;
  const key = inspect.toLowerCase();
  els.inspect.textContent = `${inspect}: binary ${bin(value)}, decimal ${value}, hex 0x${hex(value)}. ${snap.history[key] || snap.history[inspect === 'A' ? 'a' : inspect === 'B' ? 'b' : key] || 'Unchanged since reset.'}`;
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
  if (cpu.halted) setPlaying(false);
  else draw();
}

function setPlaying(on) {
  playing = on && !cpu.halted;
  clearInterval(timer);
  if (playing) timer = setInterval(stepOnce, Number(els.speed.value));
  draw();
}

function resetCpu(bytes = loaded.bytes, nextListing = listing) {
  setPlaying(false);
  loaded = { bytes, listing: nextListing };
  listing = nextListing;
  cpu = createCpu(bytes);
  inspect = null;
  draw();
}

function loadSource() {
  try {
    const assembled = assemble(els.source.value);
    els.error.textContent = '';
    resetCpu(assembled.bytes, assembled.listing);
  } catch (err) {
    els.error.textContent = err instanceof Error ? err.message : 'Could not assemble';
  }
}

function switchValue() {
  return [...els.switches.querySelectorAll('input')].reduce((n, input, i) => n | ((input.checked ? 1 : 0) << (7 - i)), 0);
}

document.getElementById('btn-play').addEventListener('click', () => setPlaying(!playing));
document.getElementById('btn-step').addEventListener('click', () => {
  setPlaying(false);
  stepOnce();
});
document.getElementById('btn-pulse').addEventListener('click', () => {
  setPlaying(false);
  stepOnce();
});
document.getElementById('btn-reset').addEventListener('click', () => resetCpu());
document.getElementById('btn-back').addEventListener('click', goBack);
document.getElementById('btn-load').addEventListener('click', loadSource);
document.getElementById('btn-load-a').addEventListener('click', () => { loadInput(cpu, switchValue(), 'a'); draw(); });
document.getElementById('btn-load-b').addEventListener('click', () => { loadInput(cpu, switchValue(), 'b'); draw(); });
document.getElementById('btn-load-ram').addEventListener('click', () => { loadInput(cpu, switchValue(), 'ram', 0x40); draw(); });
document.getElementById('program-pick').addEventListener('change', (ev) => {
  const prog = PROGRAMS[ev.target.value];
  els.source.value = prog.source;
  els.blurb.textContent = prog.blurb;
  loadSource();
});
els.speed.addEventListener('change', () => {
  if (playing) setPlaying(true);
});

function goBack() {
  if (!path.length) return;
  path = path.slice(0, -1);
  draw();
}

window.addEventListener('keydown', (ev) => {
  if (ev.target instanceof HTMLTextAreaElement) return;
  if (ev.key === ' ') {
    ev.preventDefault();
    setPlaying(!playing);
  } else if (ev.key === '.') {
    setPlaying(false);
    stepOnce();
  } else if (ev.key === 'Escape') {
    goBack();
  } else if (ev.key === 'r' || ev.key === 'R') {
    resetCpu();
  }
});

for (let i = 7; i >= 0; i--) {
  const label = document.createElement('label');
  label.innerHTML = `<input type="checkbox"> ${i}`;
  els.switches.append(label);
}

const pick = document.getElementById('program-pick');
for (const [id, prog] of Object.entries(PROGRAMS)) {
  const opt = document.createElement('option');
  opt.value = id;
  opt.textContent = prog.name;
  pick.append(opt);
}
els.source.value = PROGRAMS.add.source;
els.blurb.textContent = PROGRAMS.add.blurb;

window.addEventListener('resize', resize);
resize();

void MODULES;

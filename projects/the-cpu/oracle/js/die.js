/** Top-down Oracle package. Drawing only; simulation state is passed in. */

export const PACKAGE = { w: 1280, h: 820 };

const BOX = {
  memory: { x: 78, y: 52, w: 1124, h: 108 },
  classical: { x: 78, y: 196, w: 352, h: 548 },
  control: { x: 458, y: 372, w: 176, h: 196 },
  photonic: { x: 662, y: 196, w: 118, h: 548 },
  ai: { x: 808, y: 196, w: 394, h: 248 },
  qpu: { x: 808, y: 468, w: 188, h: 276 },
  neuro: { x: 1014, y: 468, w: 188, h: 276 }
};

const ACCENT = {
  memory: '#8aa0b8',
  classical: '#d7a15a',
  control: '#c5d0dc',
  photonic: '#f4f7fb',
  ai: '#b79cff',
  qpu: '#7ec8e3',
  neuro: '#c9a0ff'
};

export function createDie(canvas, onSelect) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, x: 0, y: 0, fit: 1 };
  let drag = null;
  let model = { selected: 'classical', live: [], flow: null, memory: 0, pulse: 0, state: null, tensorHot: false, neuro: [] };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    fit();
  }

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    view.fit = Math.min(w / PACKAGE.w, h / PACKAGE.h) * 0.94;
    view.scale = view.fit;
    view.x = (w - PACKAGE.w * view.scale) / 2;
    view.y = (h - PACKAGE.h * view.scale) / 2;
    draw();
  }

  function setModel(next) {
    model = { ...model, ...next };
    draw();
  }

  function toPackage(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left - view.x) / view.scale,
      y: (ev.clientY - rect.top - view.y) / view.scale
    };
  }

  function hit(p) {
    for (const [id, box] of Object.entries(BOX)) {
      if (p.x >= box.x && p.y >= box.y && p.x <= box.x + box.w && p.y <= box.y + box.h) return id;
    }
    return null;
  }

  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = ev.clientX - rect.left;
    const my = ev.clientY - rect.top;
    const next = Math.min(view.fit * 3.2, Math.max(view.fit * 0.7, view.scale * (ev.deltaY < 0 ? 1.08 : 0.92)));
    const k = next / view.scale;
    view.x = mx - (mx - view.x) * k;
    view.y = my - (my - view.y) * k;
    view.scale = next;
    draw();
  }, { passive: false });

  canvas.addEventListener('pointerdown', (ev) => {
    drag = { x: ev.clientX, y: ev.clientY, ox: view.x, oy: view.y, moved: false };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    view.x = drag.ox + dx;
    view.y = drag.oy + dy;
    draw();
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (drag && !drag.moved) {
      const id = hit(toPackage(ev));
      if (id) onSelect(id);
    }
    drag = null;
  });

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = canvas.width / Math.max(1, w);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0e1014';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    drawPackage();
    ctx.restore();
  }

  function drawPackage() {
    ctx.fillStyle = '#1a1d24';
    roundRect(36, 24, PACKAGE.w - 72, PACKAGE.h - 48, 28);
    ctx.fill();
    ctx.strokeStyle = '#3a4250';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#2a313c';
    ctx.lineWidth = 1;
    roundRect(52, 38, PACKAGE.w - 104, PACKAGE.h - 76, 20);
    ctx.stroke();

    drawTraces();
    for (const id of Object.keys(BOX)) drawZone(id);
    drawFlow();
  }

  function drawTraces() {
    const links = [
      ['classical', 'control'],
      ['control', 'memory'],
      ['control', 'photonic'],
      ['photonic', 'ai'],
      ['photonic', 'qpu'],
      ['photonic', 'neuro'],
      ['memory', 'ai'],
      ['memory', 'classical']
    ];
    for (const [a, b] of links) {
      const hot = model.live.includes(a) && model.live.includes(b);
      ctx.strokeStyle = hot ? 'rgba(232, 238, 246, 0.55)' : 'rgba(120, 136, 156, 0.28)';
      ctx.lineWidth = hot ? 2 : 1;
      const pa = center(BOX[a]);
      const pb = center(BOX[b]);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }

  function drawFlow() {
    if (!model.flow) return;
    const a = BOX[model.flow.from];
    const b = BOX[model.flow.to];
    if (!a || !b) return;
    const pa = center(a);
    const pb = center(b);
    const t = (model.pulse % 40) / 40;
    const x = pa.x + (pb.x - pa.x) * t;
    const y = pa.y + (pb.y - pa.y) * t;
    ctx.fillStyle = '#f7fbff';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawZone(id) {
    const box = BOX[id];
    const live = model.live.includes(id);
    const selected = model.selected === id;
    ctx.fillStyle = live ? '#242a34' : '#171b22';
    roundRect(box.x, box.y, box.w, box.h, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? ACCENT[id] : live ? ACCENT[id] : '#343c4a';
    ctx.lineWidth = selected || live ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = '#d5deea';
    ctx.font = '600 13px "IBM Plex Sans", sans-serif';
    ctx.fillText(label(id), box.x + 12, box.y + 22);
    if (id === 'classical') drawClassical(box, live);
    if (id === 'qpu') drawQpu(box, live);
    if (id === 'ai') drawAi(box, live);
    if (id === 'neuro') drawNeuro(box, live);
    if (id === 'photonic') drawPhotonic(box, live);
    if (id === 'memory') drawMemory(box, live);
    if (id === 'control') drawControl(box, live);
  }

  function drawClassical(box, live) {
    for (let i = 0; i < 8; i++) {
      const x = box.x + 22 + (i % 2) * 150;
      const y = box.y + 48 + Math.floor(i / 2) * 116;
      ctx.fillStyle = live && i < 4 ? '#c8964e' : '#2a313c';
      roundRect(x, y, 132, 96, 8);
      ctx.fill();
      ctx.fillStyle = '#f0e2cc';
      ctx.font = '12px "IBM Plex Sans", sans-serif';
      ctx.fillText(`Core ${i}`, x + 12, y + 24);
      ctx.strokeStyle = 'rgba(215, 161, 90, 0.35)';
      for (let t = 0; t < 4; t++) {
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 40 + t * 12);
        ctx.lineTo(x + 118, y + 40 + t * 12);
        ctx.stroke();
      }
    }
  }

  function drawQpu(box, live) {
    const n = model.state?.qubits || 2;
    for (let q = 0; q < n; q++) {
      const x = box.x + 36 + (q % 2) * 70;
      const y = box.y + 78 + Math.floor(q / 2) * 78;
      ctx.beginPath();
      ctx.strokeStyle = live ? '#9ad7ee' : '#3d5564';
      ctx.lineWidth = 1.5;
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = live ? '#7ec8e3' : '#2c3c48';
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d5deea';
      ctx.font = '11px "IBM Plex Sans", sans-serif';
      ctx.fillText(`q${q}`, x - 8, y + 38);
    }
  }

  function drawAi(box, live) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        const x = box.x + 18 + c * 46;
        const y = box.y + 46 + r * 46;
        const on = live && (model.tensorHot || (r + c + model.pulse) % 5 === 0);
        ctx.fillStyle = on ? '#8d74d6' : '#2a2438';
        roundRect(x, y, 36, 34, 4);
        ctx.fill();
      }
    }
  }

  function drawNeuro(box, live) {
    const layers = model.neuro.length ? model.neuro : [[0, 0, 0], [0, 0], [0]];
    layers.forEach((layer, li) => {
      layer.forEach((value, ni) => {
        const x = box.x + 36 + li * 58;
        const y = box.y + 70 + ni * 62;
        if (li < layers.length - 1) {
          layers[li + 1].forEach((_, nj) => {
            ctx.strokeStyle = live ? 'rgba(201, 160, 255, 0.45)' : 'rgba(120, 110, 140, 0.3)';
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(box.x + 36 + (li + 1) * 58, box.y + 70 + nj * 62);
            ctx.stroke();
          });
        }
        ctx.beginPath();
        ctx.fillStyle = `rgba(201, 160, 255, ${0.25 + Math.min(1, Math.abs(value)) * 0.7})`;
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function drawPhotonic(box, live) {
    for (let i = 0; i < 3; i++) {
      const x = box.x + 28 + i * 28;
      ctx.strokeStyle = live ? '#f4f7fb' : '#4a5564';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, box.y + 42);
      ctx.lineTo(x, box.y + box.h - 24);
      ctx.stroke();
      if (live) {
        const y = box.y + 48 + ((model.pulse * 7 + i * 40) % (box.h - 90));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawMemory(box, live) {
    for (let i = 0; i < 8; i++) {
      const x = box.x + 18 + i * 136;
      ctx.fillStyle = live ? '#3a4658' : '#242b36';
      roundRect(x, box.y + 40, 124, 50, 6);
      ctx.fill();
      ctx.fillStyle = '#c5d0dc';
      ctx.font = '11px "IBM Plex Sans", sans-serif';
      ctx.fillText(`Bank ${i}`, x + 12, box.y + 70);
    }
    ctx.fillStyle = '#9aabbd';
    ctx.fillText(`${model.memory} bytes staged · simulated`, box.x + 250, box.y + 22);
  }

  function drawControl(box, live) {
    ctx.strokeStyle = live ? '#e7edf5' : '#4a5564';
    ctx.strokeRect(box.x + 24, box.y + 48, box.w - 48, box.h - 72);
    ctx.fillStyle = '#d5deea';
    ctx.font = '12px "IBM Plex Sans", sans-serif';
    ctx.fillText(live ? 'coordinating' : 'standing by', box.x + 36, box.y + 110);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  return { resize, fit, setModel, draw };
}

function center(box) {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

function label(id) {
  return {
    memory: 'High-bandwidth memory',
    classical: 'Classical compute',
    control: 'Control',
    photonic: 'Photonic link',
    ai: 'AI tensor engine',
    qpu: 'Quantum unit',
    neuro: 'Neuromorphic'
  }[id];
}

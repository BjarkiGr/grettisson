import { BIT_COLORS, bits, hex, opName } from './sim.js';
import { MODULES } from './parts.js';

export const BOARD = { w: 1680, h: 1040 };

const LAYOUT = {
  clock: { x: 36, y: 52, w: 250, h: 168 },
  pc: { x: 306, y: 52, w: 280, h: 168 },
  mar: { x: 606, y: 52, w: 240, h: 168 },
  ram: { x: 866, y: 44, w: 400, h: 292 },
  control: { x: 1286, y: 44, w: 358, h: 292 },
  bus: { x: 36, y: 352, w: 1608, h: 188 },
  ir: { x: 36, y: 556, w: 280, h: 186 },
  a: { x: 336, y: 556, w: 250, h: 186 },
  alu: { x: 606, y: 556, w: 350, h: 186 },
  b: { x: 976, y: 556, w: 250, h: 186 },
  flags: { x: 1246, y: 556, w: 180, h: 186 },
  output: { x: 1246, y: 762, w: 398, h: 200 }
};

export function moduleBox(id) {
  return LAYOUT[id];
}

export function drawScene(ctx, view, snap, hoverId, hits) {
  hits.length = 0;
  if (view.level === 'board') drawBoard(ctx, snap, hoverId, hits);
  else if (view.level === 'blocks') drawBlocks(ctx, view, hoverId, hits);
  else if (view.level === 'gates') drawGates(ctx, view, hoverId, hits);
  else drawTransistors(ctx, view);
}

function drawBoard(ctx, snap, hoverId, hits) {
  wood(ctx, BOARD.w, BOARD.h);
  breadboard(ctx, 16, 16, BOARD.w - 32, BOARD.h - 32);
  rails(ctx);
  drawBus(ctx, snap);
  drawJumpers(ctx, snap);
  drawBusLabels(ctx);
  drawBusCaption(ctx, snap);

  for (const mod of MODULES) {
    if (mod.id === 'bus') continue;
    const box = LAYOUT[mod.id];
    const hot = snap.active.includes(mod.id) || hoverId === mod.id;
    drawModule(ctx, mod, box, snap, hot, hoverId === mod.id);
    hits.push({ id: mod.id, ...box });
  }
  hits.push({ id: 'bus', ...LAYOUT.bus });
}

function drawModule(ctx, mod, box, snap, hot, hover) {
  chipShadow(ctx, box);
  roundRect(ctx, box.x, box.y, box.w, box.h, 10);
  ctx.fillStyle = hover ? '#2a241c' : '#1a1714';
  ctx.fill();
  ctx.lineWidth = hot ? 3 : 1.5;
  ctx.strokeStyle = hot ? '#f0c14a' : '#6d6256';
  ctx.stroke();

  pins(ctx, box);

  ctx.fillStyle = '#f4efe4';
  ctx.font = '600 22px "IBM Plex Sans", sans-serif';
  ctx.fillText(mod.title, box.x + 16, box.y + 32);
  ctx.fillStyle = '#d9cbb6';
  ctx.font = '15px "IBM Plex Sans", sans-serif';
  ctx.fillText(mod.role, box.x + 16, box.y + 54);

  const value = moduleValue(mod.id, snap);
  if (value != null) {
    ledRow(ctx, box.x + 22, box.y + box.h - 32, value.bits, value.width);
    ctx.fillStyle = '#f7f1e4';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText(value.text, box.x + 16, box.y + 84);
  } else if (mod.id === 'clock') {
    ctx.fillStyle = snap.halted ? '#8a8175' : '#7dce6a';
    ctx.beginPath();
    ctx.arc(box.x + 30, box.y + 92, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f1e4';
    ctx.font = '18px "IBM Plex Sans", sans-serif';
    ctx.fillText(snap.halted ? 'halted' : snap.step < 0 ? 'ready' : `step T${snap.step}`, box.x + 50, box.y + 96);
  } else if (mod.id === 'control') {
    ctx.fillStyle = '#f7f1e4';
    ctx.font = '18px "IBM Plex Mono", monospace';
    const step = snap.step < 0 ? 'T–' : `T${snap.step}`;
    ctx.fillText(`${step}   ${snap.cycles ? opName(snap.op) : '—'}`, box.x + 16, box.y + 84);
    const names = Object.keys(snap.signals).filter((k) => snap.signals[k]);
    ctx.fillStyle = '#f0c14a';
    ctx.font = '15px "IBM Plex Sans", sans-serif';
    wrapText(ctx, names.length ? names.join('   ') : 'no signals high', box.x + 16, box.y + 116, box.w - 32, 20);
  } else if (mod.id === 'alu') {
    ctx.fillStyle = '#f7f1e4';
    ctx.font = '20px "IBM Plex Mono", monospace';
    ctx.fillText(`${snap.a} ${snap.signals.SU ? '−' : '+'} ${snap.b} = ${snap.alu}`, box.x + 16, box.y + 86);
    ledRow(ctx, box.x + 22, box.y + box.h - 32, bits(snap.alu), 8);
  } else if (mod.id === 'flags') {
    flagLamp(ctx, box.x + 28, box.y + 100, 'Z', snap.zero);
    flagLamp(ctx, box.x + 100, box.y + 100, 'C', snap.carry);
  } else if (mod.id === 'ram') {
    ctx.fillStyle = '#f7f1e4';
    ctx.font = '15px "IBM Plex Mono", monospace';
    const page = snap.mar & 0xf0;
    ctx.fillStyle = '#d9cbb6';
    ctx.font = '14px "IBM Plex Mono", monospace';
    ctx.fillText(`MDR ${hex(snap.mdr || 0)}   page ${hex(page)}`, box.x + 16, box.y + 70);
    ctx.font = '15px "IBM Plex Mono", monospace';
    for (let i = 0; i < 16; i++) {
      const addr = page + i;
      const col = i < 8 ? 0 : 1;
      const row = i % 8;
      const x = box.x + 16 + col * 190;
      const y = box.y + 92 + row * 22;
      ctx.fillStyle = addr === snap.mar ? '#f0c14a' : '#d9cbb6';
      ctx.fillText(`${hex(addr)}  ${hex(snap.ram[addr])}  ${String(snap.ram[addr]).padStart(3, ' ')}`, x, y);
    }
  }
}

function moduleValue(id, snap) {
  const map = {
    pc: [snap.pc, 8],
    mar: [snap.mar, 8],
    ir: [snap.ir, 8],
    a: [snap.a, 8],
    b: [snap.b, 8],
    output: [snap.out, 8]
  };
  const pair = map[id];
  if (!pair) return null;
  const [value, width] = pair;
  return {
    width,
    bits: bits(value, width),
    text: width === 4 ? `${value}    ${value.toString(2).padStart(4, '0')}` : `${value}    0x${hex(value)}`
  };
}

function busWireY(bit) {
  return LAYOUT.bus.y + 52 + (7 - bit) * 16;
}

function drawBus(ctx, snap) {
  const box = LAYOUT.bus;
  roundRect(ctx, box.x, box.y, box.w, box.h, 8);
  ctx.fillStyle = 'rgba(255,252,244,0.42)';
  ctx.fill();
  for (let bit = 7; bit >= 0; bit--) {
    const y = busWireY(bit);
    const on = ((snap.bus >> bit) & 1) === 1;
    drawInsulatedWire(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(box.x + 86, y);
      ctx.lineTo(box.x + box.w - 22, y);
    }, BIT_COLORS[bit], on ? 9 : 8, on);
    pinHead(ctx, box.x + 86, y);
    pinHead(ctx, box.x + box.w - 22, y);
  }
}

function drawBusLabels(ctx) {
  const box = LAYOUT.bus;
  for (let bit = 7; bit >= 0; bit--) {
    const y = busWireY(bit);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.92)';
    roundRect(ctx, box.x + 8, y - 9, 52, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#3d2a14';
    ctx.font = '600 14px "IBM Plex Sans", sans-serif';
    ctx.fillText(`bit ${bit}`, box.x + 14, y + 5);
  }
}

function drawJumpers(ctx, snap) {
  const links = [
    ['pc', 0],
    ['mar', 1],
    ['ram', 2],
    ['ir', 3],
    ['a', 4],
    ['alu', 5],
    ['b', 6],
    ['output', 7]
  ];
  for (const [id, lane] of links) {
    const box = LAYOUT[id];
    const fromTop = box.y < LAYOUT.bus.y;
    const count = 8;
    const active = snap.busFrom === id || snap.active.includes(id);
    const wireColor = id === 'pc' || id === 'mar' ? '#e0b400' : '#2f6fdb';
    for (let bit = 0; bit < count; bit++) {
      const on = active && ((snap.bus >> bit) & 1) === 1;
      const endY = busWireY(bit);
    let startX = box.x + 22 + bit * ((box.w - 44) / Math.max(1, count - 1));
    let startY = fromTop ? box.y + box.h - 1 : box.y + 1;
    let endX = Math.max(LAYOUT.bus.x + 118, Math.min(LAYOUT.bus.x + LAYOUT.bus.w - 36, startX + (lane - 3.5) * 3));
    if (id === 'output') {
      startX = box.x + box.w - 6;
      startY = box.y + 36 + bit * 14;
      endX = LAYOUT.bus.x + LAYOUT.bus.w - 48;
    }
    const bend = fromTop ? 16 : -14;
    drawInsulatedWire(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      if (id === 'output') {
        const channel = BOARD.w - 36 - bit * 6;
        ctx.bezierCurveTo(channel, startY, channel, endY + 28, endX, endY);
      } else {
        ctx.bezierCurveTo(startX, startY + bend, endX, endY - bend, endX, endY);
      }
    }, wireColor, on ? 7.5 : 6.5, on);
    pinHead(ctx, endX, endY);
    }
  }

  const c = LAYOUT.control;
  const targets = [
    [LAYOUT.pc.x + LAYOUT.pc.w - 18, LAYOUT.pc.y + LAYOUT.pc.h + 2],
    [LAYOUT.ram.x + 24, LAYOUT.ram.y + LAYOUT.ram.h + 2],
    [LAYOUT.a.x + LAYOUT.a.w - 20, LAYOUT.a.y - 2],
    [LAYOUT.ir.x + LAYOUT.ir.w - 20, LAYOUT.ir.y - 2]
  ];
  const controlColors = ['#c0392b', '#c0392b', '#c0392b', '#c0392b'];
  targets.forEach(([tx, ty], i) => {
    const sx = c.x + 40 + i * 22;
    const sy = c.y + c.h - 1;
    const lit = snap.active.includes('control');
    drawInsulatedWire(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx - 10, sy + 36, tx + 40, ty - 28, tx, ty);
    }, controlColors[i], lit ? 7 : 6, lit);
    pinHead(ctx, sx, sy);
    pinHead(ctx, tx, ty);
  });
  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  roundRect(ctx, c.x + 8, c.y + c.h + 8, 118, 22, 5);
  ctx.fill();
  label(ctx, 'control wires', c.x + 16, c.y + c.h + 23, '#6a4a1e');
}

function drawBusCaption(ctx, snap) {
  const box = LAYOUT.bus;
  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  roundRect(ctx, box.x + 8, box.y + 6, 292, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#3d2a14';
  ctx.font = '600 15px "IBM Plex Sans", sans-serif';
  const shown = snap.busFrom ? `${snap.bus.toString(2).padStart(8, '0')} from ${snap.busFrom}` : 'idle';
  ctx.fillText(`data bus  ·  ${shown}`, box.x + 16, box.y + 23);
  // clock wire
  const clk = LAYOUT.clock;
  drawInsulatedWire(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(clk.x + clk.w - 8, clk.y + 28);
    ctx.lineTo(LAYOUT.control.x + 18, clk.y + 28);
  }, '#2f9e44', snap.halted ? 5 : 6.5, !snap.halted);
}

function drawInsulatedWire(ctx, path, color, width, lit) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.translate(1.2, 2.2);
  path();
  ctx.strokeStyle = 'rgba(42, 26, 12, 0.28)';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = tint(color, -46);
  ctx.lineWidth = width;
  ctx.stroke();
  path();
  ctx.strokeStyle = lit ? tint(color, 18) : color;
  ctx.lineWidth = Math.max(2, width - 2.4);
  ctx.stroke();
  ctx.translate(-0.4, -width * 0.18);
  path();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = Math.max(1.3, width * 0.22);
  ctx.stroke();
  ctx.restore();
}

function pinHead(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#d9d3c7';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#8a8478';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 0.6, y - 0.7, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();
}

function tint(hex, delta) {
  const n = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, v + delta))).join(',')})`;
}

function drawBlocks(ctx, view, hoverId, hits) {
  wood(ctx, BOARD.w, BOARD.h);
  breadboard(ctx, 24, 78, BOARD.w - 48, BOARD.h - 110);
  ctx.fillStyle = '#2b2118';
  ctx.font = '600 32px "IBM Plex Sans", sans-serif';
  ctx.fillText(view.title, 40, 48);
  ctx.fillStyle = '#5c4630';
  ctx.font = '18px "IBM Plex Sans", sans-serif';
  ctx.fillText(view.role, 40, 74);

  const items = view.items || [];
  const cols = items.length > 10 ? 4 : items.length > 4 ? 3 : 2;
  const gap = 16;
  const left = 56;
  const top = 110;
  const width = (BOARD.w - 112 - gap * (cols - 1)) / cols;
  const rows = Math.ceil(items.length / cols);
  const height = Math.max(96, (BOARD.h - 200 - gap * (rows - 1)) / rows);

  items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const box = {
      x: left + col * (width + gap),
      y: top + row * (height + gap),
      w: width,
      h: height
    };
    const hover = hoverId === item.id;
    roundRect(ctx, box.x, box.y, box.w, box.h, 8);
    ctx.fillStyle = item.hot ? '#243018' : '#1c1916';
    ctx.fill();
    ctx.strokeStyle = hover || item.hot ? '#f0c14a' : '#7a6a58';
    ctx.lineWidth = hover ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f6f0e6';
    ctx.font = '600 20px "IBM Plex Sans", sans-serif';
    ctx.fillText(item.title, box.x + 14, box.y + 32);
    ctx.fillStyle = '#e4d5c2';
    ctx.font = '16px "IBM Plex Sans", sans-serif';
    wrapText(ctx, item.subtitle || '', box.x + 14, box.y + 58, box.w - 28, 20);
    if (item.bit != null) lamp(ctx, box.x + box.w - 28, box.y + 24, item.bit);
    hits.push({ id: item.id, ...box });
  });
}

function drawGates(ctx, view, hoverId, hits) {
  paper(ctx);
  ctx.fillStyle = '#243044';
  ctx.font = '600 34px "IBM Plex Sans", sans-serif';
  ctx.fillText(view.title, 48, 56);
  ctx.fillStyle = '#3d4c63';
  ctx.font = '18px "IBM Plex Sans", sans-serif';
  wrapText(ctx, view.role || '', 48, 86, 1500, 22);
  ctx.fillStyle = '#5c6b82';
  ctx.font = '16px "IBM Plex Sans", sans-serif';
  ctx.fillText('Click a gate to open its transistors.', 48, 128);

  const gates = view.gates || [];
  const cols = gates.length <= 2 ? gates.length || 1 : gates.length <= 6 ? 3 : 4;
  gates.forEach((g, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const placed = { ...g, x: 90 + col * 390, y: 230 + row * 230 };
    const hover = hoverId === g.id;
    drawGateSymbol(ctx, placed, hover);
    hits.push({ id: g.id, x: placed.x - 40, y: placed.y - 70, w: 300, h: 170 });
  });
}

function drawGateSymbol(ctx, g, hover) {
  const x = g.x;
  const y = g.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.7, 1.7);
  ctx.translate(-x, -y);
  ctx.lineWidth = hover ? 3 : 2;
  ctx.strokeStyle = g.out ? '#0b7a3b' : '#243044';
  ctx.fillStyle = hover ? '#fff7df' : '#fffdf8';
  ctx.beginPath();
  if (g.type === 'NOT' || g.type === 'BUF') {
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x, y + 22);
    ctx.lineTo(x + 46, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (g.type === 'NOT') {
      ctx.beginPath();
      ctx.arc(x + 54, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    roundRect(ctx, x, y - 24, 64, 48, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#243044';
    ctx.font = '600 13px "IBM Plex Sans", sans-serif';
    ctx.fillText(g.type, x + 10, y + 4);
  }
  ctx.fillStyle = '#243044';
  ctx.font = '12px "IBM Plex Sans", sans-serif';
  ctx.fillText(g.type === 'NOT' || g.type === 'BUF' ? g.type : '', x, y - 30);
  const inText = g.inputs.map((v, i) => `${g.names?.[i] || 'in'}=${v}`).join('  ');
  ctx.fillText(inText, x, y + 42);
  ctx.fillStyle = g.out ? '#0b7a3b' : '#8a3140';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText(`out ${g.out}`, x + 78, y + 4);

  // input stubs
  ctx.strokeStyle = '#5c6b82';
  ctx.lineWidth = 2;
  g.inputs.forEach((v, i) => {
    const iy = y - 10 + i * 20;
    ctx.beginPath();
    ctx.moveTo(x - 28, iy);
    ctx.lineTo(x, iy);
    ctx.strokeStyle = v ? '#0b7a3b' : '#8a3140';
    ctx.stroke();
  });
  ctx.restore();
}

function drawTransistors(ctx, view) {
  paper(ctx);
  ctx.fillStyle = '#243044';
  ctx.font = '600 34px "IBM Plex Sans", sans-serif';
  ctx.fillText(view.title, 48, 56);
  ctx.fillStyle = '#3d4c63';
  ctx.font = '18px "IBM Plex Sans", sans-serif';
  wrapText(ctx, view.live || view.role || '', 48, 88, 1560, 22);

  const devices = view.transistors?.devices || [];
  const cols = devices.length <= 4 ? 2 : 3;
  devices.forEach((d, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 56 + col * 530;
    const y = 150 + row * 210;
    drawFet(ctx, d, x, y);
  });

  // power rails legend
  ctx.fillStyle = '#243044';
  ctx.font = '14px "IBM Plex Sans", sans-serif';
  ctx.fillText('Green body = conducting.  PMOS pulls toward 1 (top).  NMOS pulls toward 0 (bottom).', 40, BOARD.h - 36);
}

function drawFet(ctx, d, x, y) {
  roundRect(ctx, x, y, 500, 190, 10);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.strokeStyle = '#c5b79a';
  ctx.stroke();

  const on = !!d.on;
  ctx.strokeStyle = on ? '#0b7a3b' : '#7a8494';
  ctx.fillStyle = on ? '#d9f5e3' : '#f3f0ea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + 70, y + 78, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // gate bar
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 78);
  ctx.lineTo(x + 8, y + 78);
  ctx.stroke();
  // channel
  ctx.beginPath();
  ctx.moveTo(x + 70, y + 42);
  ctx.lineTo(x + 70, y + 114);
  ctx.stroke();
  if (d.kind === 'PMOS') {
    ctx.beginPath();
    ctx.arc(x + 22, y + 78, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#243044';
  ctx.font = '600 22px "IBM Plex Sans", sans-serif';
  ctx.fillText(`${d.kind}  ${d.id}`, x + 130, y + 46);
  ctx.font = '17px "IBM Plex Sans", sans-serif';
  ctx.fillText(`gate: ${d.gate}`, x + 130, y + 76);
  ctx.fillText(d.role || '', x + 130, y + 102);
  if (d.stage) ctx.fillText(d.stage, x + 130, y + 128);
  ctx.fillStyle = on ? '#0b7a3b' : '#8a3140';
  ctx.font = '600 18px "IBM Plex Sans", sans-serif';
  ctx.fillText(on ? 'ON  — conducting' : 'OFF — open', x + 130, y + 160);
}

function wood(ctx, w, h) {
  ctx.fillStyle = '#6b4630';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 220, 170, 0.04)';
  for (let y = 0; y < h; y += 7) ctx.fillRect(0, y, w, 2);
}

function breadboard(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#f3e6c4';
  ctx.fill();
  ctx.strokeStyle = '#d7c49a';
  ctx.stroke();
  ctx.fillStyle = '#e4d3aa';
  for (let yy = y + 16; yy < y + h - 10; yy += 14) {
    for (let xx = x + 16; xx < x + w - 10; xx += 14) {
      ctx.beginPath();
      ctx.arc(xx, yy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function rails(ctx) {
  drawInsulatedWire(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(40, 27);
    ctx.lineTo(BOARD.w - 40, 27);
  }, '#c0392b', 7, false);
  drawInsulatedWire(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(40, BOARD.h - 27);
    ctx.lineTo(BOARD.w - 40, BOARD.h - 27);
  }, '#1c2833', 7, false);
  ctx.fillStyle = '#5a241c';
  ctx.font = '600 13px "IBM Plex Sans", sans-serif';
  ctx.fillText('+5 V', 52, 46);
  ctx.fillStyle = '#1c2833';
  ctx.fillText('GND', 52, BOARD.h - 40);
}

function paper(ctx) {
  ctx.fillStyle = '#f7f1e2';
  ctx.fillRect(0, 0, BOARD.w, BOARD.h);
  ctx.strokeStyle = 'rgba(80, 110, 150, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < BOARD.w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, BOARD.h);
    ctx.stroke();
  }
  for (let y = 0; y < BOARD.h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(BOARD.w, y);
    ctx.stroke();
  }
}

function pins(ctx, box) {
  ctx.fillStyle = '#c0b7a6';
  for (let i = 0; i < 6; i++) {
    const px = box.x + 18 + i * 16;
    ctx.fillRect(px, box.y - 6, 6, 8);
    ctx.fillRect(px, box.y + box.h - 2, 6, 8);
  }
}

function chipShadow(ctx, box) {
  ctx.fillStyle = 'rgba(40, 24, 10, 0.18)';
  roundRect(ctx, box.x + 3, box.y + 4, box.w, box.h, 10);
  ctx.fill();
}

function ledRow(ctx, x, y, bitList, width) {
  const shown = bitList.slice(0, width);
  shown.forEach((bit, i) => lamp(ctx, x + i * 20, y, bit));
}

function lamp(ctx, x, y, on) {
  ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = on ? '#ef3b3b' : '#5c5348';
  ctx.fill();
  if (on) {
    ctx.fillStyle = 'rgba(255, 80, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function flagLamp(ctx, x, y, name, on) {
  lamp(ctx, x, y, on ? 1 : 0);
  ctx.fillStyle = '#f6f0e6';
  ctx.font = '600 18px "IBM Plex Sans", sans-serif';
  ctx.fillText(name, x + 16, y + 6);
}

function label(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = '15px "IBM Plex Sans", sans-serif';
  ctx.fillText(text, x, y);
}

function wrapText(ctx, text, x, y, max, lh) {
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width > max) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lh;
    } else line = next;
  }
  if (line) ctx.fillText(line, x, yy);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

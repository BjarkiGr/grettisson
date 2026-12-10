// =========================================================
// Canvas renderer. Draws the grid, wires, components, pins,
// selection and the in-progress wire. Pure drawing - it reads the
// circuit + camera + view state and never mutates them.
// Colors mirror the GOTHAM theme tokens in /styles/stylesheet.css.
// =========================================================
import { defOf, sizeOf, pinPosition, pinsOf } from '../core/component.js';
import { isHigh, isNonZero, formatHex } from '../core/value.js';
import { getMacro } from '../core/macros.js';

export const GRID = 20; // world units between grid lines

const FONT_DISPLAY = "'Chakra Petch', 'Segoe UI', system-ui, sans-serif";

const C = {
  bg: '#0a0c13',
  gridMinor: 'rgba(148, 163, 204, 0.055)',
  gridMajor: 'rgba(148, 163, 204, 0.11)',
  wireLow: '#39415a',
  wireHigh: '#ffb02e',
  wireSel: '#3fe0ff',
  bodyFill: '#151a27',
  bodyStroke: '#2c3450',
  bodySel: '#3fe0ff',
  text: '#e9e7de',
  textDim: '#9aa0b4',
  pinLow: '#5d6378',
  pinHigh: '#ffb02e',
  ledOff: '#232a3b',
  ledOn: '#ffb02e',
  hover: 'rgba(63, 224, 255, 0.55)',
};

// Size the canvas backing store for the device pixel ratio and return a
// context whose transform is pre-scaled so we can draw in CSS pixels.
export function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawGrid(ctx, w, h, camera) {
  const tl = camera.screenToWorld(0, 0);
  const br = camera.screenToWorld(w, h);
  const major = GRID * 5;
  const startX = Math.floor(tl.x / GRID) * GRID;
  const endX = Math.ceil(br.x / GRID) * GRID;
  const startY = Math.floor(tl.y / GRID) * GRID;
  const endY = Math.ceil(br.y / GRID) * GRID;
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.gridMinor;
  ctx.beginPath();
  for (let x = startX; x <= endX; x += GRID) {
    if (((x % major) + major) % major === 0) continue;
    const s = camera.worldToScreen(x, 0);
    ctx.moveTo(Math.round(s.x) + 0.5, 0);
    ctx.lineTo(Math.round(s.x) + 0.5, h);
  }
  for (let y = startY; y <= endY; y += GRID) {
    if (((y % major) + major) % major === 0) continue;
    const s = camera.worldToScreen(0, y);
    ctx.moveTo(0, Math.round(s.y) + 0.5);
    ctx.lineTo(w, Math.round(s.y) + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = C.gridMajor;
  ctx.beginPath();
  for (let x = Math.floor(startX / major) * major; x <= endX; x += major) {
    const s = camera.worldToScreen(x, 0);
    ctx.moveTo(Math.round(s.x) + 0.5, 0);
    ctx.lineTo(Math.round(s.x) + 0.5, h);
  }
  for (let y = Math.floor(startY / major) * major; y <= endY; y += major) {
    const s = camera.worldToScreen(0, y);
    ctx.moveTo(0, Math.round(s.y) + 0.5);
    ctx.lineTo(w, Math.round(s.y) + 0.5);
  }
  ctx.stroke();
}

function wirePath(ctx, camera, fromComp, fromPin, toComp, toPin) {
  const a = pinPosition(fromComp, 'out', fromPin);
  const b = pinPosition(toComp, 'in', toPin);
  const p1 = camera.worldToScreen(a.x, a.y);
  const p2 = camera.worldToScreen(b.x, b.y);
  const dx = Math.max(30, Math.abs(p2.x - p1.x) * 0.5);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.bezierCurveTo(p1.x + dx, p1.y, p2.x - dx, p2.y, p2.x, p2.y);
}

function drawWires(ctx, circuit, camera, view) {
  for (const wire of circuit.wires) {
    const fromComp = circuit.getComponent(wire.from.comp);
    const toComp = circuit.getComponent(wire.to.comp);
    if (!fromComp || !toComp) continue;
    const value = fromComp.out[wire.from.pin];
    const high = isNonZero(value);
    const sel = view.selectedWire === wire.id;
    wirePath(ctx, camera, fromComp, wire.from.pin, toComp, wire.to.pin);
    ctx.strokeStyle = sel ? C.wireSel : (high ? C.wireHigh : C.wireLow);
    ctx.lineWidth = sel ? 3 : (Array.isArray(value) ? 3 : 2);
    ctx.stroke();
  }
}

function drawPins(ctx, camera, comp, dir, view) {
  const pins = dir === 'in' ? pinsOf(comp).inputs : pinsOf(comp).outputs;
  const r = Math.max(2.5, 4 * camera.zoom);
  for (let i = 0; i < pins.length; i++) {
    const wp = pinPosition(comp, dir, i);
    const sp = camera.worldToScreen(wp.x, wp.y);
    const value = dir === 'in' ? comp.in[i] : comp.out[i];
    ctx.fillStyle = isNonZero(value) ? C.pinHigh : C.pinLow;
    if (pins[i].width > 1) {
      const s = r * 1.7; // bus pins render as squares
      ctx.fillRect(sp.x - s / 2, sp.y - s / 2, s, s);
    } else {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const hp = view.hoverPin;
    if (hp && hp.comp === comp.id && hp.dir === dir && hp.pin === i) {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r + 3, 0, Math.PI * 2);
      ctx.strokeStyle = C.hover;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawLed(ctx, comp, tl, sw, sh, camera) {
  const on = isHigh(comp.in[0]);
  const cx = tl.x + sw / 2;
  const cy = tl.y + sh / 2;
  const r = Math.min(sw, sh) * 0.26;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (on) {
    ctx.save();
    ctx.shadowColor = C.ledOn;
    ctx.shadowBlur = 15 * camera.zoom;
    ctx.fillStyle = C.ledOn;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = C.ledOff;
    ctx.fill();
    ctx.strokeStyle = C.bodyStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = C.textDim;
  ctx.font = Math.max(8, 9 * camera.zoom) + 'px ' + FONT_DISPLAY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('LED', cx, tl.y + 3 * camera.zoom);
}

function drawSwitch(ctx, comp, tl, sw, sh, camera) {
  const on = !!comp.props.value;
  const cx = tl.x + sw / 2;
  const cy = tl.y + sh / 2;
  const pw = sw * 0.52;
  const ph = sh * 0.26;
  const px = cx - pw / 2;
  const py = cy - ph / 2;
  ctx.fillStyle = on ? C.wireHigh : C.ledOff;
  roundRect(ctx, px, py, pw, ph, ph / 2);
  ctx.fill();
  const kr = ph * 0.42;
  const kx = on ? px + pw - kr - 2 : px + kr + 2;
  ctx.fillStyle = on ? '#1a1206' : C.textDim;
  ctx.beginPath();
  ctx.arc(kx, cy, kr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.textDim;
  ctx.font = Math.max(8, 9 * camera.zoom) + 'px ' + FONT_DISPLAY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SWITCH', cx, tl.y + 3 * camera.zoom);
}

function drawBusValue(ctx, tl, sw, sh, camera, value, tag) {
  ctx.fillStyle = C.textDim;
  ctx.font = Math.max(8, 9 * camera.zoom) + 'px ' + FONT_DISPLAY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(tag, tl.x + sw / 2, tl.y + 3 * camera.zoom);
  ctx.fillStyle = isNonZero(value) ? C.wireHigh : C.textDim;
  ctx.font = '600 ' + Math.max(10, 15 * camera.zoom) + 'px ' + FONT_DISPLAY;
  ctx.textBaseline = 'middle';
  ctx.fillText(formatHex(value), tl.x + sw / 2, tl.y + sh / 2 + 4 * camera.zoom);
}

function drawComponent(ctx, camera, comp, view) {
  const def = defOf(comp);
  const size = sizeOf(comp);
  const tl = camera.worldToScreen(comp.x, comp.y);
  const sw = size.w * camera.zoom;
  const sh = size.h * camera.zoom;
  const selected = view.selection.has(comp.id);

  ctx.fillStyle = C.bodyFill;
  roundRect(ctx, tl.x, tl.y, sw, sh, 6 * camera.zoom);
  ctx.fill();
  ctx.strokeStyle = selected ? C.bodySel : C.bodyStroke;
  ctx.lineWidth = selected ? 2 : 1;
  ctx.stroke();

  if (comp.type === 'LED') {
    drawLed(ctx, comp, tl, sw, sh, camera);
  } else if (comp.type === 'SWITCH') {
    drawSwitch(ctx, comp, tl, sw, sh, camera);
  } else if (comp.type === 'OUTPUT') {
    drawBusValue(ctx, tl, sw, sh, camera, comp.in[0], 'OUT');
  } else if (comp.type === 'INPUT') {
    drawBusValue(ctx, tl, sw, sh, camera, comp.out[0], 'IN');
  } else {
    let label = def.label;
    if (comp.type === 'MACRO') {
      const macro = getMacro(comp.props.macroId);
      label = (macro && macro.name) || 'Preset';
    }
    ctx.fillStyle = C.text;
    ctx.font = '600 ' + Math.max(9, 13 * camera.zoom) + 'px ' + FONT_DISPLAY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, tl.x + sw / 2, tl.y + sh / 2);
  }

  drawPins(ctx, camera, comp, 'in', view);
  drawPins(ctx, camera, comp, 'out', view);
}

function drawWiringPreview(ctx, circuit, camera, view) {
  const w = view.wiring;
  if (!w) return;
  const fromComp = circuit.getComponent(w.from.comp);
  if (!fromComp) return;
  const a = pinPosition(fromComp, w.from.dir, w.from.pin);
  const p1 = camera.worldToScreen(a.x, a.y);
  const p2 = camera.worldToScreen(w.cursor.x, w.cursor.y);
  const dx = Math.max(30, Math.abs(p2.x - p1.x) * 0.5);
  ctx.save();
  ctx.strokeStyle = C.wireSel;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  if (w.from.dir === 'out') {
    ctx.bezierCurveTo(p1.x + dx, p1.y, p2.x - dx, p2.y, p2.x, p2.y);
  } else {
    ctx.bezierCurveTo(p1.x - dx, p1.y, p2.x + dx, p2.y, p2.x, p2.y);
  }
  ctx.stroke();
  ctx.restore();
}

export function render(canvas, circuit, camera, view) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, w, h);
  if (view.grid) drawGrid(ctx, w, h, camera);
  drawWires(ctx, circuit, camera, view);
  for (const comp of circuit.components.values()) {
    drawComponent(ctx, camera, comp, view);
  }
  drawWiringPreview(ctx, circuit, camera, view);
}
// =========================================================
// Editor interactions: hit testing, pointer / wheel / keyboard
// handling, wiring, moving, selection, deletion and undo/redo.
// Owns the view state the renderer draws and mutates the circuit
// through History so every structural edit is undoable.
// =========================================================
import { Camera } from './camera.js';
import { render, GRID } from './renderer.js';
import { pinPosition, pointInComponent, defOf } from '../core/component.js';
import { get } from '../core/registry.js';
import { toJson, restoreInto } from '../core/serializer.js';

function snap(v) { return Math.round(v / GRID) * GRID; }

function bezierPoint(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

function samePin(a, b) {
  if (!a || !b) return a === b;
  return a.comp === b.comp && a.dir === b.dir && a.pin === b.pin;
}

export class Editor {
  constructor(canvas, deps) {
    this.canvas = canvas;
    this.circuit = deps.circuit;
    this.simulator = deps.simulator;
    this.history = deps.history;
    this.onChange = deps.onChange || (() => {});
    this.onLog = deps.onLog || (() => {});
    this.camera = new Camera();
    this.view = {
      selection: new Set(),
      selectedWire: null,
      hoverPin: null,
      wiring: null,
      grid: true,
    };
    this.drag = null;
    this.pendingType = null;
    this.pendingProps = null;
    this._preEdit = null;
    this._renderPending = false;
    this.simRunning = false;
    this.simSpeed = 4;
    this._simTimer = null;
    this._bind();
  }

  _bind() {
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---- coordinates + hit testing ----
  canvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top, rect };
  }

  hitPin(sx, sy) {
    const threshold = 9;
    let best = null;
    let bestDist = threshold;
    for (const comp of this.circuit.components.values()) {
      const def = defOf(comp);
      for (const dir of ['in', 'out']) {
        const pins = dir === 'in' ? (def.inputs || []) : (def.outputs || []);
        for (let i = 0; i < pins.length; i++) {
          const wp = pinPosition(comp, dir, i);
          const sp = this.camera.worldToScreen(wp.x, wp.y);
          const d = Math.hypot(sp.x - sx, sp.y - sy);
          if (d < bestDist) { bestDist = d; best = { comp: comp.id, dir, pin: i }; }
        }
      }
    }
    return best;
  }

  hitWire(sx, sy) {
    const threshold = 6;
    for (const wire of this.circuit.wires) {
      const fromComp = this.circuit.getComponent(wire.from.comp);
      const toComp = this.circuit.getComponent(wire.to.comp);
      if (!fromComp || !toComp) continue;
      const a = pinPosition(fromComp, 'out', wire.from.pin);
      const b = pinPosition(toComp, 'in', wire.to.pin);
      const p1 = this.camera.worldToScreen(a.x, a.y);
      const p2 = this.camera.worldToScreen(b.x, b.y);
      const dx = Math.max(30, Math.abs(p2.x - p1.x) * 0.5);
      const c1 = { x: p1.x + dx, y: p1.y };
      const c2 = { x: p2.x - dx, y: p2.y };
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const pt = bezierPoint(p1, c1, c2, p2, t);
        if (Math.hypot(pt.x - sx, pt.y - sy) < threshold) return wire;
      }
    }
    return null;
  }

  hitTest(sx, sy) {
    const pin = this.hitPin(sx, sy);
    if (pin) return { type: 'pin', ...pin };
    const wire = this.hitWire(sx, sy);
    if (wire) return { type: 'wire', wire };
    const world = this.camera.screenToWorld(sx, sy);
    for (const comp of this.circuit.components.values()) {
      if (pointInComponent(comp, world.x, world.y)) return { type: 'component', comp };
    }
    return null;
  }

  updateCursor(hit) {
    let cursor = 'grab';
    if (this.pendingType) cursor = 'copy';
    else if (hit && hit.type === 'pin') cursor = 'crosshair';
    else if (hit && hit.type === 'component') cursor = 'move';
    else if (hit && hit.type === 'wire') cursor = 'pointer';
    this.canvas.style.cursor = cursor;
  }

  // ---- pointer events ----
  onPointerDown(e) {
    this.canvas.setPointerCapture(e.pointerId);
    const { sx, sy } = this.canvasPos(e);
    const world = this.camera.screenToWorld(sx, sy);

    if (e.button === 1) { // middle mouse pans
      this.drag = { type: 'pan', lastX: e.clientX, lastY: e.clientY };
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;

    if (this.pendingType) {
      this.placeComponent(this.pendingType, world.x, world.y, this.pendingProps);
      this.pendingType = null;
      this.pendingProps = null;
      this.drag = null;
      return;
    }

    const hit = this.hitTest(sx, sy);
    if (hit && hit.type === 'pin') {
      this.view.wiring = { from: { comp: hit.comp, dir: hit.dir, pin: hit.pin }, cursor: world };
      this.drag = { type: 'wiring' };
      this.refresh();
      return;
    }
    if (hit && hit.type === 'component') {
      const comp = hit.comp;
      if (!this.view.selection.has(comp.id)) {
        this.view.selection.clear();
        this.view.selection.add(comp.id);
        this.view.selectedWire = null;
      }
      this._preEdit = toJson(this.circuit);
      this.drag = { type: 'move', comp, startWorld: world, origX: comp.x, origY: comp.y, moved: false };
      this.refresh();
      return;
    }
    if (hit && hit.type === 'wire') {
      this.view.selection.clear();
      this.view.selectedWire = hit.wire.id;
      this.drag = null;
      this.refresh();
      return;
    }
    // empty space: deselect and pan
    this.view.selection.clear();
    this.view.selectedWire = null;
    this.drag = { type: 'pan', lastX: e.clientX, lastY: e.clientY, empty: true };
    this.refresh();
  }

  onPointerMove(e) {
    const { sx, sy } = this.canvasPos(e);
    const world = this.camera.screenToWorld(sx, sy);

    if (!this.drag) {
      const hit = this.hitTest(sx, sy);
      const newHover = hit && hit.type === 'pin' ? { comp: hit.comp, dir: hit.dir, pin: hit.pin } : null;
      if (!samePin(newHover, this.view.hoverPin)) {
        this.view.hoverPin = newHover;
        this.refresh();
      }
      this.updateCursor(hit);
      return;
    }

    if (this.drag.type === 'pan') {
      const dx = e.clientX - this.drag.lastX;
      const dy = e.clientY - this.drag.lastY;
      this.drag.lastX = e.clientX;
      this.drag.lastY = e.clientY;
      this.camera.pan(dx, dy);
      this.refresh();
      return;
    }

    if (this.drag.type === 'move') {
      const comp = this.drag.comp;
      let nx = world.x - (this.drag.startWorld.x - this.drag.origX);
      let ny = world.y - (this.drag.startWorld.y - this.drag.origY);
      if (this.view.grid) { nx = snap(nx); ny = snap(ny); }
      nx = Math.round(nx); ny = Math.round(ny);
      if (nx !== comp.x || ny !== comp.y) {
        comp.x = nx; comp.y = ny;
        this.drag.moved = true;
        this.refresh();
      }
      return;
    }

    if (this.drag.type === 'wiring') {
      this.view.wiring.cursor = world;
      const hit = this.hitTest(sx, sy);
      this.view.hoverPin = hit && hit.type === 'pin' ? { comp: hit.comp, dir: hit.dir, pin: hit.pin } : null;
      this.refresh();
      return;
    }
  }

  onPointerUp(e) {
    try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const drag = this.drag;
    this.drag = null;
    const { sx, sy } = this.canvasPos(e);

    if (drag && drag.type === 'wiring') {
      const wiring = this.view.wiring;
      this.view.wiring = null;
      this.view.hoverPin = null;
      const hit = this.hitTest(sx, sy);
      if (hit && hit.type === 'pin') {
        const target = { comp: hit.comp, dir: hit.dir, pin: hit.pin };
        const res = this.tryConnect(wiring.from, target);
        if (!res.ok) this.onLog(res.reason || 'invalid connection');
      }
      this.refresh();
      return;
    }

    if (drag && drag.type === 'move') {
      if (drag.moved) {
        this.history.commit(this._preEdit);
        this.onLog('moved ' + drag.comp.type);
      } else if (drag.comp.type === 'SWITCH') {
        this.toggle(drag.comp.id); // a click (no drag) toggles a switch
      }
      this._preEdit = null;
      this.refresh();
      return;
    }

    this._preEdit = null;
    this.refresh();
  }

  onWheel(e) {
    e.preventDefault();
    const { sx, sy } = this.canvasPos(e);
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    this.camera.zoomAt(sx, sy, factor);
    this.refresh();
  }

  onKeyDown(e) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.deleteSelection()) e.preventDefault();
    } else if ((e.ctrlKey || e.metaKey) && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.redo(); else this.undo();
    } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
      e.preventDefault();
      this.redo();
    } else if (e.key === 'Escape') {
      this.view.wiring = null;
      this.pendingType = null;
      this.pendingProps = null;
      this.view.selection.clear();
      this.view.selectedWire = null;
      this.refresh();
    }
  }

  // ---- mutations ----
  tryConnect(a, b) {
    let outPin, inPin;
    if (a.dir === 'out' && b.dir === 'in') { outPin = a; inPin = b; }
    else if (a.dir === 'in' && b.dir === 'out') { outPin = b; inPin = a; }
    else return { ok: false, reason: 'connect an output to an input' };
    if (outPin.comp === inPin.comp) return { ok: false, reason: 'a component cannot drive itself' };
    const pre = toJson(this.circuit);
    const res = this.circuit.connect(outPin.comp, outPin.pin, inPin.comp, inPin.pin);
    if (res.ok) {
      this.history.commit(pre);
      this.simulator.settle();
      this.onLog('wired ' + outPin.comp + '.' + outPin.pin + ' -> ' + inPin.comp + '.' + inPin.pin);
    }
    return res;
  }

  placeComponent(type, wx, wy, props) {
    const def = get(type);
    const size = typeof def.size === 'function' ? def.size({ props: props || {} }) : (def.size || { w: 84, h: 56 });
    let x = wx - size.w / 2;
    let y = wy - size.h / 2;
    if (this.view.grid) { x = snap(x); y = snap(y); }
    const pre = toJson(this.circuit);
    const comp = this.circuit.addComponent(type, Math.round(x), Math.round(y), props || {});
    this.history.commit(pre);
    this.view.selection.clear();
    this.view.selection.add(comp.id);
    this.simulator.settle();
    this.onLog('placed ' + type);
    this.refresh();
    return comp;
  }

  // Place from a library drop at client (viewport) coordinates.
  placeAtClient(type, clientX, clientY, props) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    if (sx < 0 || sy < 0 || sx > rect.width || sy > rect.height) return false;
    const world = this.camera.screenToWorld(sx, sy);
    this.placeComponent(type, world.x, world.y, props);
    return true;
  }

  armPlacement(type, props) {
    this.pendingType = type;
    this.pendingProps = props || null;
    this.refresh();
  }

  deleteSelection() {
    const sel = [...this.view.selection];
    const wireId = this.view.selectedWire;
    if (!sel.length && !wireId) return false;
    const pre = toJson(this.circuit);
    for (const id of sel) this.circuit.removeComponent(id);
    if (wireId) this.circuit.removeWire(wireId);
    this.history.commit(pre);
    this.view.selection.clear();
    this.view.selectedWire = null;
    this.simulator.settle();
    this.onLog('deleted selection');
    this.refresh();
    return true;
  }

  toggle(compId) {
    const comp = this.circuit.getComponent(compId);
    if (!comp || comp.type !== 'SWITCH') return;
    comp.props.value = comp.props.value ? 0 : 1;
    this.simulator.settle();
    this.onLog('switch -> ' + comp.props.value);
    this.refresh();
  }

  undo() {
    if (this.history.undo()) {
      this.view.selection.clear();
      this.view.selectedWire = null;
      this.simulator.settle();
      this.onLog('undo');
      this.refresh();
    }
  }

  redo() {
    if (this.history.redo()) {
      this.view.selection.clear();
      this.view.selectedWire = null;
      this.simulator.settle();
      this.onLog('redo');
      this.refresh();
    }
  }

  toggleGrid() {
    this.view.grid = !this.view.grid;
    this.refresh();
    return this.view.grid;
  }

  load(data) {
    restoreInto(this.circuit, data);
    this.history.reset();
    this.view.selection.clear();
    this.view.selectedWire = null;
    this.view.wiring = null;
    this.simulator.settle();
    this.onLog('loaded "' + this.circuit.name + '"');
    this.refresh();
  }

  newCircuit(name) {
    this.circuit.clear();
    this.circuit.name = name || 'Untitled';
    this.history.reset();
    this.view.selection.clear();
    this.view.selectedWire = null;
    this.view.wiring = null;
    this.simulator.settle();
    this.onLog('new circuit');
    this.refresh();
  }

  getSelection() {
    return [...this.view.selection].map((id) => this.circuit.getComponent(id)).filter(Boolean);
  }

  getSelectedComponent() {
    const sel = this.getSelection();
    return sel.length === 1 ? sel[0] : null;
  }

  // ---- simulation run control ----
  startSim() {
    if (this.simRunning) return;
    this.simRunning = true;
    const loop = () => {
      if (!this.simRunning) return;
      this.simulator.tick();
      this.refresh();
      this._simTimer = setTimeout(loop, 1000 / this.simSpeed);
    };
    this._simTimer = setTimeout(loop, 1000 / this.simSpeed);
    this.onChange();
  }

  stopSim() {
    this.simRunning = false;
    if (this._simTimer) { clearTimeout(this._simTimer); this._simTimer = null; }
    this.onChange();
  }

  toggleSim() {
    if (this.simRunning) this.stopSim(); else this.startSim();
  }

  stepSim() {
    this.simulator.tick();
    this.refresh();
  }

  setSpeed(ticksPerSecond) {
    this.simSpeed = ticksPerSecond;
    if (this.simRunning) { this.stopSim(); this.startSim(); }
    this.onChange();
  }

  scheduleRender() {
    if (this._renderPending) return;
    this._renderPending = true;
    requestAnimationFrame(() => {
      this._renderPending = false;
      render(this.canvas, this.circuit, this.camera, this.view);
      this.onChange();
    });
  }

  refresh() { this.scheduleRender(); }
}
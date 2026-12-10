// =========================================================
// Circuit model: the components and wires a user has built.
// Pure data + operations; no DOM. The Simulator reads this, the
// Serializer snapshots it, the Editor mutates it.
// =========================================================
import { createComponent, pinsOf } from './component.js';

let wireSeq = 0;
function nextWireId() {
  wireSeq += 1;
  return 'w' + Date.now().toString(36) + '_' + wireSeq.toString(36);
}

export class Circuit {
  constructor() {
    this.components = new Map(); // id -> component instance
    this.wires = [];             // { id, from:{comp,pin}, to:{comp,pin} }
    this.name = 'Untitled';
  }

  addComponent(type, x, y, props, id) {
    const comp = createComponent(type, x, y, props, id);
    this.components.set(comp.id, comp);
    return comp;
  }

  getComponent(id) { return this.components.get(id); }

  removeComponent(id) {
    if (!this.components.has(id)) return false;
    this.components.delete(id);
    this.wires = this.wires.filter((w) => w.from.comp !== id && w.to.comp !== id);
    return true;
  }

  // The wire driving an input pin, if any (one driver per input).
  wireToInput(compId, pin) {
    return this.wires.find((w) => w.to.comp === compId && w.to.pin === pin) || null;
  }

  // Wires driven by an output pin.
  wiresFromOutput(compId, pin) {
    return this.wires.filter((w) => w.from.comp === compId && w.from.pin === pin);
  }

  // Connect output (fromCompId, fromPin) -> input (toCompId, toPin).
  // Replaces any existing wire on the target input. Returns { ok, reason?, wire? }.
  connect(fromCompId, fromPin, toCompId, toPin) {
    if (fromCompId === toCompId) return { ok: false, reason: 'a component cannot drive itself' };
    const fromComp = this.getComponent(fromCompId);
    const toComp = this.getComponent(toCompId);
    if (!fromComp || !toComp) return { ok: false, reason: 'component not found' };
    const nOut = pinsOf(fromComp).outputs.length;
    const nIn = pinsOf(toComp).inputs.length;
    if (fromPin < 0 || fromPin >= nOut) return { ok: false, reason: 'no such output pin' };
    if (toPin < 0 || toPin >= nIn) return { ok: false, reason: 'no such input pin' };
    const existing = this.wireToInput(toCompId, toPin);
    if (existing) this.wires = this.wires.filter((w) => w !== existing);
    const wire = { id: nextWireId(), from: { comp: fromCompId, pin: fromPin }, to: { comp: toCompId, pin: toPin } };
    this.wires.push(wire);
    return { ok: true, wire };
  }

  removeWire(id) {
    const before = this.wires.length;
    this.wires = this.wires.filter((w) => w.id !== id);
    return this.wires.length !== before;
  }

  clear() {
    this.components.clear();
    this.wires = [];
  }
}
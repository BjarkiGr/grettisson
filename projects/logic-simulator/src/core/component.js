// =========================================================
// Component instances + pin geometry.
// An instance is plain data { id, type, x, y, props, state, in, out }
// so it serializes by value. Behaviour lives in the registry
// definition's evaluate(); geometry lives here.
//
// Pin widths can be fixed or driven by component props:
//   { name, width: 'W'  } -> the component's data width  (def.widthProp)
//   { name, width: 'AW' } -> the component's address width (def.addrProp)
//   { name, width: 3 }    -> a literal width
// =========================================================
import { get } from './registry.js';
import { defaultValue, asBus } from './value.js';

let idSeq = 0;
export function nextId(prefix = 'c') {
  idSeq += 1;
  return prefix + Date.now().toString(36) + '_' + idSeq.toString(36);
}

// Simple normalization (no prop-driven widths).
export function normalizePins(pins = []) {
  return pins.map((p, i) =>
    typeof p === 'string'
      ? { name: p, width: 1 }
      : { name: p.name || ('p' + i), width: p.width === 'W' || p.width === 'AW' ? 1 : (p.width || 1) });
}

// Resolve a definition's pin specs against props.
export function resolvePins(def, props) {
  const dataW = (props && props[def.widthProp || 'width']) || def.width || 1;
  const addrW = (props && props[def.addrProp || 'addrWidth']) || def.addrWidth || 1;
  const resolve = (pins) => (pins || []).map((p, i) => {
    if (typeof p === 'string') return { name: p, width: 1 };
    let w;
    if (p.width === 'W') w = dataW;
    else if (p.width === 'AW') w = addrW;
    else w = p.width || 1;
    return { name: p.name || ('p' + i), width: w };
  });
  return { inputs: resolve(def.inputs), outputs: resolve(def.outputs) };
}

export function createComponent(type, x = 0, y = 0, props = {}, id = null) {
  const def = get(type);
  const merged = Object.assign({}, def.defaultProps ? def.defaultProps() : {}, props);
  const pins = def.getPins ? def.getPins(merged) : resolvePins(def, merged);
  return {
    id: id || nextId(),
    type,
    x: Math.round(x),
    y: Math.round(y),
    props: merged,
    state: {},
    in: pins.inputs.map((p) => defaultValue(p.width)),
    out: pins.outputs.map((p) => defaultValue(p.width)),
  };
}

export function defOf(comp) { return get(comp.type); }

// Resolved input/output pin specs for a live component instance.
export function pinsOf(comp) {
  const def = defOf(comp);
  if (def.getPins) return def.getPins(comp.props);
  return resolvePins(def, comp.props);
}

export function sizeOf(comp) {
  const def = defOf(comp);
  if (typeof def.size === 'function') return def.size(comp);
  return def.size || { w: 84, h: 56 };
}

export function boundsOf(comp) {
  const s = sizeOf(comp);
  return { x: comp.x, y: comp.y, w: s.w, h: s.h };
}

// World-space centre of a pin. dir = 'in' | 'out'.
export function pinPosition(comp, dir, index) {
  const pins = pinsOf(comp);
  const list = dir === 'in' ? pins.inputs : pins.outputs;
  const s = sizeOf(comp);
  const n = list.length || 1;
  return {
    x: dir === 'in' ? comp.x : comp.x + s.w,
    y: comp.y + ((index + 1) * s.h) / (n + 1),
  };
}

export function pointInComponent(comp, wx, wy) {
  const b = boundsOf(comp);
  return wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h;
}
// Resize a component's in/out arrays after its width prop changed,
// preserving existing bit values where the width allows.
export function resizeComponent(comp) {
  const pins = pinsOf(comp);
  const resizeVal = (old, width) => {
    if (width === 1) return Array.isArray(old) ? (old[0] ? 1 : 0) : (old ? 1 : 0);
    return asBus(old, width);
  };
  comp.in = pins.inputs.map((p, i) => resizeVal(comp.in[i], p.width));
  comp.out = pins.outputs.map((p, i) => resizeVal(comp.out[i], p.width));
}
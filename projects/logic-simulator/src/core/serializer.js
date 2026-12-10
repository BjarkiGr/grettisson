// =========================================================
// Serialization: circuit <-> plain JSON, plus localStorage
// persistence and file export/import. The pure toJson/fromJson/
// restoreInto functions have no DOM/localStorage dependency, so
// Node can unit-test the round-trip.
// =========================================================
import { Circuit } from './circuit.js';
import { has } from './registry.js';

export const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'logic-simulator:projects';

// Pure: circuit -> plain JSON object.
export function toJson(circuit) {
  return {
    version: SCHEMA_VERSION,
    name: circuit.name || 'Untitled',
    components: [...circuit.components.values()].map((c) => ({
      id: c.id, type: c.type, x: c.x, y: c.y,
      props: c.props, state: c.state,
    })),
    wires: circuit.wires.map((w) => ({ id: w.id, from: { ...w.from }, to: { ...w.to } })),
  };
}

// Load JSON data into an existing circuit (used by undo/redo and load),
// preserving component ids so wires keep referencing them.
export function restoreInto(circuit, data) {
  circuit.clear();
  circuit.name = (data && data.name) || 'Untitled';
  if (!data || !Array.isArray(data.components) || !Array.isArray(data.wires)) return circuit;
  for (const c of data.components) {
    if (!has(c.type)) continue; // defensively skip unknown types
    const comp = circuit.addComponent(c.type, c.x || 0, c.y || 0, c.props || {}, c.id || null);
    if (c.state && typeof c.state === 'object') comp.state = Object.assign({}, c.state);
  }
  for (const w of data.wires) {
    if (!w || !w.from || !w.to) continue;
    circuit.connect(w.from.comp, w.from.pin, w.to.comp, w.to.pin);
  }
  return circuit;
}

// Pure: plain JSON object -> a new circuit. Throws on bad shape.
export function fromJson(data) {
  if (!data || typeof data !== 'object') throw new Error('invalid circuit data');
  if (!Array.isArray(data.components) || !Array.isArray(data.wires)) {
    throw new Error('circuit data missing components/wires');
  }
  return restoreInto(new Circuit(), data);
}

// ---- localStorage persistence (browser only; guarded for Node) ----

function readStore() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeStore(store) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch (e) {
    return false;
  }
}

export function listSaved() {
  return Object.keys(readStore()).sort();
}

export function saveProject(name, circuit) {
  const store = readStore();
  store[name] = { savedAt: Date.now(), data: toJson(circuit) };
  return writeStore(store);
}

export function loadProject(name) {
  const store = readStore();
  const entry = store[name];
  if (!entry || !entry.data) return null;
  try {
    return fromJson(entry.data);
  } catch (e) {
    return null;
  }
}

export function deleteProject(name) {
  const store = readStore();
  if (!(name in store)) return false;
  delete store[name];
  return writeStore(store);
}

// ---- file export / import (browser only) ----
export function downloadJson(circuit, filename) {
  try {
    const blob = new Blob([JSON.stringify(toJson(circuit), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || (circuit.name || 'circuit') + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch (e) {
    return false;
  }
}

export function readFileAsCircuit(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(fromJson(JSON.parse(reader.result)));
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = () => reject(reader.error || new Error('read failed'));
    reader.readAsText(file);
  });
}
// Raw stored JSON for a saved project (used by the Open dialog), or null.
export function getProjectData(name) {
  const store = readStore();
  const entry = store[name];
  return entry && entry.data ? entry.data : null;
}
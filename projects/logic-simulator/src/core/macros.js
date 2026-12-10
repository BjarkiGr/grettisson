// =========================================================
// Macro (preset) library.
// A macro is a reusable sub-circuit: serialized circuit data plus
// its input/output port mapping. Built-in macros ship with the app;
// user macros persist to localStorage. This module only stores and
// retrieves definitions - simulation lives in components/macro.js.
// =========================================================

const macros = new Map();
let seq = 0;
const USER_KEY = 'logic-simulator:macros';

export function nextMacroId() {
  seq += 1;
  return 'macro-' + Date.now().toString(36) + '_' + seq.toString(36);
}

export function registerMacro(macro) {
  if (!macro || !macro.id) throw new Error('macro needs an id');
  macros.set(macro.id, macro);
  return macro;
}

export function getMacro(id) {
  return (id && macros.get(id)) || null;
}

export function listMacros() {
  return [...macros.values()];
}

export function deleteMacro(id) {
  const existed = macros.delete(id);
  deleteUserMacro(id);
  return existed;
}

export function clearMacros() {
  macros.clear();
}

// ---- user macro persistence (localStorage, guarded for Node) ----
function readUser() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(USER_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) { return {}; }
}

function writeUser(map) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(USER_KEY, JSON.stringify(map));
    return true;
  } catch (e) { return false; }
}

export function saveUserMacro(macro) {
  const map = readUser();
  map[macro.id] = macro;
  return writeUser(map);
}

export function deleteUserMacro(id) {
  const map = readUser();
  if (!(id in map)) return false;
  delete map[id];
  return writeUser(map);
}

export function loadUserMacros() {
  const map = readUser();
  let n = 0;
  for (const id of Object.keys(map)) {
    if (!macros.has(id)) { macros.set(id, map[id]); n++; }
  }
  return n;
}
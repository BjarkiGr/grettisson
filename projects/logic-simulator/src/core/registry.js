// =========================================================
// Component-type registry.
// A definition describes a component's pins, size, category and
// behaviour. Instances are created from definitions by the Circuit
// and serialize by type, so save/load and undo are plain JSON.
// =========================================================

const definitions = new Map();

export function register(def) {
  if (!def || !def.type) throw new Error('component definition needs a type');
  if (definitions.has(def.type)) throw new Error('duplicate component type: ' + def.type);
  definitions.set(def.type, def);
}

export function get(type) {
  const def = definitions.get(type);
  if (!def) throw new Error('unknown component type: ' + type);
  return def;
}

export function has(type) {
  return definitions.has(type);
}

export function all() {
  return [...definitions.values()];
}

// Definitions grouped by category (Map<category, def[]>), stable order,
// for the library sidebar.
export function byCategory() {
  const groups = new Map();
  for (const def of definitions.values()) {
    const cat = def.category || 'Other';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(def);
  }
  return groups;
}

export function clear() {
  definitions.clear();
}
// DOM-stub boot test: runs the real main.js boot() against a minimal fake
// DOM to verify the app wires up, renders and loads an example without
// throwing. Complements smoke.mjs (which covers the pure logic).
// Run: node projects/logic-simulator/test/dom-smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { all } from '../src/core/registry.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
  if (!ok) failures++;
}

// ---- minimal DOM stubs ----
function makeCtx() {
  return new Proxy({}, {
    get(t, p) {
      if (typeof p === 'symbol') return undefined;
      if (!(p in t)) t[p] = function () {};
      return t[p];
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

function makeClassList() {
  const set = new Set();
  return {
    _set: set,
    add(c) { set.add(c); },
    remove(c) { set.delete(c); },
    contains(c) { return set.has(c); },
    toggle(c, force) {
      const has = set.has(c);
      const want = force === undefined ? !has : !!force;
      if (want) set.add(c); else set.delete(c);
      return want;
    },
  };
}

function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    listeners: {},
    _innerHTML: '',
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    type: '',
    className: '',
    id: '',
    title: '',
    href: '',
    download: '',
    width: 0,
    height: 0,
    parentNode: null,
    classList: makeClassList(),
    appendChild(child) { this.children.push(child); if (child) child.parentNode = this; return child; },
    removeChild(child) { this.children = this.children.filter((c) => c !== child); if (child) child.parentNode = null; return child; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {},
    setAttribute(k, v) { this.attributes[k] = v; },
    getAttribute(k) { return this.attributes[k]; },
    click() { (this.listeners['click'] || []).forEach((fn) => fn({ target: this, preventDefault() {} })); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 }; },
    getContext() { return makeCtx(); },
    setPointerCapture() {},
    releasePointerCapture() {},
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
  };
  Object.defineProperty(el, 'innerHTML', {
    configurable: true,
    get() { return el._innerHTML; },
    set(v) { el._innerHTML = v; el.children = []; },
  });
  return el;
}

const els = {
  'workspace-canvas': makeEl('canvas'),
  'library': makeEl('div'),
  'properties': makeEl('div'),
  'toolbar': makeEl('nav'),
  'statusbar': makeEl('footer'),
};

global.document = {
  readyState: 'complete',
  body: makeEl('body'),
  getElementById(id) { return els[id] || null; },
  createElement(tag) { return makeEl(tag); },
  createTextNode(text) { return { nodeType: 3, textContent: text, parentNode: null }; },
  addEventListener() {},
};
global.window = {
  devicePixelRatio: 1,
  addEventListener() {},
  removeEventListener() {},
  alert() {},
};
global.requestAnimationFrame = (cb) => { cb(); return 1; };
global.fetch = (url) => {
  const file = String(url).split('/').pop();
  const data = JSON.parse(readFileSync(path.join(dir, 'examples', file), 'utf8'));
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
};

function findById(root, id) {
  if (!root) return null;
  if (root.id === id) return root;
  for (const child of root.children || []) {
    const found = findById(child, id);
    if (found) return found;
  }
  return null;
}
function countClass(root, cls) {
  let n = 0;
  const walk = (el) => {
    if (!el) return;
    if (el.className && String(el.className).split(/\s+/).includes(cls)) n++;
    for (const child of el.children || []) walk(child);
  };
  walk(root);
  return n;
}

// ---- run the real app ----
let bootError = null;
try {
  await import('../src/main.js');
} catch (e) {
  bootError = e;
}
check('boot() runs without throwing', bootError === null);
if (bootError) console.log('      ' + (bootError.stack || bootError.message || bootError));

// let the auto-load fetch microtasks settle
await new Promise((r) => setTimeout(r, 25));

check('library rendered component groups', els['library'].children.length >= 1);
check('library lists registered components', countClass(els['library'], 'lib-item') >= all().length - 1);
check('toolbar rendered', els['toolbar'].children.length >= 1);
check('toolbar has New button', findById(els['toolbar'], 'tb-new') !== null);
check('toolbar has Undo button', findById(els['toolbar'], 'tb-undo') !== null);
check('toolbar has Delete button', findById(els['toolbar'], 'tb-delete') !== null);
check('properties panel rendered', els['properties'].children.length >= 1);
check('statusbar rendered', els['statusbar'].children.length >= 1);

console.log(failures === 0 ? 'All DOM-boot checks passed.' : (failures + ' check(s) failed.'));
process.exit(failures === 0 ? 0 : 1);
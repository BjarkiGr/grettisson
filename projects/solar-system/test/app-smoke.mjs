// Integration smoke test: boot the whole app against a stub DOM
// and canvas, run animation frames, and drive the controls.
//
// main.js is the one file the other suites cannot reach, because
// it touches the document at import time. This test installs the
// stubs as globals first, then imports it dynamically, so broken
// wiring or a missing element shows up here rather than as a
// blank page in a browser.
// Run: node projects/solar-system/test/app-smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(dir, 'index.html'), 'utf8');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

// --- Canvas 2D context stub -----------------------------------
function makeCtx() {
  const calls = { fillRect: 0, stroke: 0, fill: 0, arc: 0, fillText: 0, moveTo: 0, lineTo: 0 };
  const ctx = {
    calls,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
    textAlign: '', textBaseline: '', lineJoin: '', globalAlpha: 1,
    shadowColor: '', shadowBlur: 0
  };
  for (const m of ['clearRect', 'closePath', 'save', 'restore', 'setTransform', 'beginPath']) {
    ctx[m] = () => {};
  }
  ctx.fillRect = () => { calls.fillRect++; };
  ctx.stroke = () => { calls.stroke++; };
  ctx.fill = () => { calls.fill++; };
  ctx.arc = () => { calls.arc++; };
  ctx.fillText = () => { calls.fillText++; };
  ctx.moveTo = () => { calls.moveTo++; };
  ctx.lineTo = () => { calls.lineTo++; };
  ctx.createRadialGradient = () => ({ addColorStop: () => {} });
  return ctx;
}

// --- Element stub ---------------------------------------------
function makeEl(id) {
  const ctx = makeCtx();
  return {
    id, ctx,
    innerHTML: '', textContent: '', value: '', hidden: false,
    width: 300, height: 190, dataset: {}, style: {},
    listeners: {},
    addEventListener(type, fn) {
      (this.listeners[type] ||= []).push(fn);
    },
    dispatch(type, ev) {
      for (const fn of this.listeners[type] || []) fn(ev);
    },
    setAttribute(k, v) { this['attr:' + k] = v; },
    getAttribute(k) { return this['attr:' + k] ?? null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    getBoundingClientRect() { return { width: 1200, height: 800, left: 0, top: 0 }; },
    getContext() { return ctx; },
    toBlob(cb) { cb({ size: 1 }); },
    setPointerCapture() {},
    click() {}
  };
}

// --- Globals ---------------------------------------------------
const elements = new Map();
const docListeners = {};
const winListeners = {};
let rafQueue = [];

const documentStub = {
  readyState: 'complete',
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  },
  addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
  createElement() { return makeEl('created'); }
};

const windowStub = {
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); }
};

const store = new Map();
const localStorageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};

globalThis.document = documentStub;
globalThis.window = windowStub;
globalThis.localStorage = localStorageStub;
globalThis.requestAnimationFrame = (fn) => { rafQueue.push(fn); return rafQueue.length; };
globalThis.URL.createObjectURL = () => 'blob:stub';
globalThis.URL.revokeObjectURL = () => {};

/** Run queued animation frames, advancing the clock. */
function runFrames(count, startAt = 0) {
  let t = startAt;
  for (let i = 0; i < count; i++) {
    const q = rafQueue;
    rafQueue = [];
    t += 16.7;
    for (const fn of q) fn(t);
  }
  return t;
}

// --- Boot ------------------------------------------------------
let bootError = null;
try {
  await import('../src/main.js');
} catch (e) {
  bootError = e;
}

check('main.js imports and boots without throwing', !bootError);
if (bootError) {
  console.log('  ' + bootError.stack.split('\n').slice(0, 5).join('\n  '));
  console.log(`\n${failures + 1} check(s) failed.`);
  process.exit(1);
}

const $ = (id) => documentStub.getElementById(id);

// 1. Every element the app asked for was actually created.
check('the app looked up the canvas', elements.has('space'));
check('the app looked up the body list', elements.has('body-list'));
check('the app looked up the toggles', elements.has('toggles'));
check('the app looked up the status bar', elements.has('statusbar'));

// 2. Panels were populated during init.
check('body list was rendered', $('body-list').innerHTML.includes('body-row'));
check('body list rendered all 10 bodies',
  ($('body-list').innerHTML.match(/class="body-row"/g) || []).length === 10);
check('toggles were rendered', $('toggles').innerHTML.includes('data-toggle="showOrbits"'));
check('toggles rendered all 8 options',
  ($('toggles').innerHTML.match(/class="toggle"/g) || []).length === 8);
check('info panel was rendered', $('info-panel').innerHTML.length > 0);
check('events panel was rendered', $('events-panel').innerHTML.length > 0);
check('date readout was set', $('date-readout').textContent.length > 0);
check('JD readout was set', $('jd-readout').textContent.startsWith('JD '));
check('speed readout was set', $('speed-readout').textContent.length > 0);
check('status bar was set', $('statusbar').textContent.length > 0);
check('compression readout was set', $('compression-readout').textContent.length > 0);

// 3. Controls were initialised from the loaded state.
check('speed slider has a value', $('speed').value !== '');
check('compression slider has a value', $('compression').value !== '');
check('size slider has a value', $('size-scale').value !== '');
check('moon spread slider has a value', $('moon-spread').value !== '');
check('date input has a value', $('date-input').value.match(/^\d{4}-\d{2}-\d{2}$/) !== null);

// 4. The animation loop actually draws.
const before = $('space').ctx.calls.fillRect;
runFrames(3);
check('frames were re-queued', rafQueue.length > 0);
check('drawing happened', $('space').ctx.calls.fillRect > before);
check('orbits or stars were stroked', $('space').ctx.calls.stroke > 0);
check('bodies were filled', $('space').ctx.calls.arc > 0);
check('labels were drawn', $('space').ctx.calls.fillText > 0);

// 5. Settings persist to localStorage.
check('settings were saved', store.has('grettisson.solar-system.v1'));
const saved = JSON.parse(store.get('grettisson.solar-system.v1'));
check('saved settings carry the compression', typeof saved.settings.compression === 'number');
check('saved settings carry the camera', typeof saved.camera.distance === 'number');

// 6. Driving the controls changes state.
$('play-btn').dispatch('click', {});
runFrames(1);
check('play button toggled', $('play-btn').textContent === 'Play' || $('play-btn').textContent === 'Pause');

$('now-btn').dispatch('click', {});
runFrames(1);
check('the Now button set a date', $('date-readout').textContent.length > 0);

$('step-fwd').dispatch('click', {});
$('step-back').dispatch('click', {});
runFrames(1);
check('stepping time did not throw', true);

$('speed').value = '3';
$('speed').dispatch('input', {});
check('speed slider updates its readout', $('speed-readout').textContent.length > 0);

$('compression').value = '0.9';
$('compression').dispatch('input', {});
runFrames(2);
check('compression slider updates its readout', $('compression-readout').textContent === '0.90');

// A synthetic element that behaves like a real one: the app calls
// dataset *and* setAttribute on whatever closest() hands back.
const fakeBtn = (dataset) => ({
  dataset,
  setAttribute(k, v) { this['attr:' + k] = v; },
  getAttribute(k) { return this['attr:' + k] ?? null; }
});

$('body-list').dispatch('click', {
  target: { closest: (sel) => (sel === '[data-body]' ? fakeBtn({ body: 'jupiter' }) : null) }
});
runFrames(1);
check('selecting a body updates the info panel', $('info-panel').innerHTML.includes('Jupiter'));

const orbitBtn = fakeBtn({ toggle: 'showOrbits' });
$('toggles').dispatch('click', {
  target: { closest: (sel) => (sel === '[data-toggle]' ? orbitBtn : null) }
});
runFrames(1);
check('toggling orbits did not throw', true);
check('toggling orbits flipped the chip', orbitBtn.getAttribute('aria-pressed') === 'false');

// 7. Keyboard shortcuts.
// The overlay carries the hidden attribute in the HTML, so it
// starts closed; the stub has to agree or the toggle inverts.
$('help-overlay').hidden = true;

const key = (k) => {
  for (const fn of winListeners.keydown || []) {
    fn({ key: k, target: { tagName: 'BODY' }, preventDefault() {} });
  }
};
key(' ');
key('ArrowRight');
key('ArrowLeft');
key('n');
key('r');
key('f');
key('5');
runFrames(1);
check('selecting planet 5 updated the info panel', $('info-panel').innerHTML.includes('Jupiter'));
key('?');
check('the help overlay opened', $('help-overlay').hidden === false);
key('Escape');
check('Escape closed the help overlay', $('help-overlay').hidden === true);

// Keys typed into a field must not be hijacked.
let hijacked = false;
for (const fn of winListeners.keydown || []) {
  fn({
    key: ' ', target: { tagName: 'INPUT' },
    preventDefault() { hijacked = true; }
  });
}
check('typing in a field is not hijacked', !hijacked);

// 8. Pointer handling.
const canvas = $('space');
canvas.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 });
canvas.dispatch('pointermove', { pointerId: 1, clientX: 140, clientY: 120 });
canvas.dispatch('pointerup', { pointerId: 1, clientX: 140, clientY: 120 });
runFrames(1);
check('dragging the camera did not throw', true);

canvas.dispatch('wheel', { deltaY: 120, preventDefault() {} });
runFrames(1);
check('zooming did not throw', true);

// 9. Resize.
for (const fn of winListeners.resize || []) fn();
runFrames(1);
check('resizing did not throw', true);

// 10. The page itself is coherent.
check('canvas element exists in the HTML', html.includes('id="space"'));
check('retro canvas exists in the HTML', html.includes('id="retro-canvas"'));
check('no duplicate ids in the HTML', (() => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  return new Set(ids).size === ids.length;
})());

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
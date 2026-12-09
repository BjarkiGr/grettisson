// =========================================================
// Solar System — application.
//
// Owns the state (what instant is shown, what is selected, what
// is switched on), runs the animation loop, and wires the DOM
// controls to it. The astronomy lives in astro.js / sky.js and
// the drawing in render.js; this file only orchestrates.
// =========================================================

import { dateToJD, jdToDate } from './astro.js';
import { PLANETS, BODIES, bodyById } from './bodies.js';
import { Scene } from './scene.js';
import { Renderer } from './render.js';
import { DEFAULT_SETTINGS } from './display.js';
import { makeCamera, orbitCamera, zoomCamera, clamp } from './camera.js';
import { findConjunctions, findOppositions } from './sky.js';
import {
  formatDate, formatSpeed, renderBodyList, renderInfo,
  renderEvents, drawRetroPlot
} from './ui.js';

const STORAGE_KEY = 'grettisson.solar-system.v1';

/** Display switches, in the order they appear. */
const TOGGLES = [
  { key: 'showOrbits', label: 'Orbits', hotkey: 'o' },
  { key: 'showLabels', label: 'Labels', hotkey: 'l' },
  { key: 'showMoons', label: 'Moons', hotkey: 'm' },
  { key: 'showBelts', label: 'Belts' },
  { key: 'showTrails', label: 'Trails' },
  { key: 'showGrid', label: 'Grid' },
  { key: 'showStars', label: 'Stars' },
  { key: 'trueSizes', label: 'True sizes' }
];

/** How many days of motion a trail point represents. */
const TRAIL_SPACING_DAYS = 4;
const TRAIL_MAX_POINTS = 220;

const state = {
  jd: dateToJD(new Date()),
  playing: true,
  speedExp: 1,
  settings: { ...DEFAULT_SETTINGS },
  selectedId: 'earth',
  followId: null,
  trails: new Map(),
  lastTrailJd: null,
  reducedMotion: false,
  items: []
};

const el = {};
let canvas, renderer, scene, camera;

function $(id) { return document.getElementById(id); }

/** Days of simulated time per second of wall clock. */
function daysPerSecond() {
  return Math.pow(10, state.speedExp);
}

/** Persist the settings and the view, so a reload feels seamless. */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      settings: state.settings,
      speedExp: state.speedExp,
      selectedId: state.selectedId,
      camera: {
        yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance,
        target: camera.target
      }
    }));
  } catch {
    // Private browsing or a full quota — the app still works.
  }
}

/**
 * Save, but at most twice a second. Dragging and wheel-zoom fire
 * constantly, and writing to localStorage on every event would
 * be pure waste.
 */
let lastSaveAt = 0;
function saveThrottled() {
  const now = Date.now();
  if (now - lastSaveAt < 500) return;
  lastSaveAt = now;
  save();
}

function load() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    saved = null;
  }
  if (!saved) return;

  if (saved.settings) Object.assign(state.settings, saved.settings);
  if (typeof saved.speedExp === 'number') state.speedExp = saved.speedExp;
  if (saved.selectedId && bodyById(saved.selectedId)) state.selectedId = saved.selectedId;
  if (saved.camera) {
    camera.yaw = saved.camera.yaw ?? camera.yaw;
    camera.pitch = clamp(saved.camera.pitch ?? camera.pitch, -1.55, 1.55);
    camera.distance = clamp(saved.camera.distance ?? camera.distance,
      camera.minDistance, camera.maxDistance);
    if (saved.camera.target) {
      camera.target.x = saved.camera.target.x ?? 0;
      camera.target.y = saved.camera.target.y ?? 0;
      camera.target.z = saved.camera.target.z ?? 0;
    }
  }
}

/** Rebuild the trail history from scratch (after a big time jump). */
function resetTrails() {
  state.trails.clear();
  state.lastTrailJd = null;
}

/** Record a trail point if enough simulated time has passed. */
function recordTrails(built) {
  if (!state.settings.showTrails) return;
  if (state.lastTrailJd === null || Math.abs(state.jd - state.lastTrailJd) >= TRAIL_SPACING_DAYS) {
    for (const d of built.drawables) {
      if (d.isStar) continue;
      let pts = state.trails.get(d.id);
      if (!pts) { pts = []; state.trails.set(d.id, pts); }
      pts.push({ ...d.pos });
      while (pts.length > TRAIL_MAX_POINTS) pts.shift();
    }
    state.lastTrailJd = state.jd;
  }
}

/** Recompute the sky-event feed. Cheap enough to run on demand. */
function refreshEvents() {
  const earth = bodyById('earth');
  const others = PLANETS.filter((p) => p.id !== 'earth');

  const conj = findConjunctions(state.jd, others, earth.el, 730, 2, 0.6)
    .slice(0, 6)
    .map((c) => ({
      label: `${c.nameA} + ${c.nameB}`,
      jd: c.jd,
      sep: c.sep
    }));

  const opp = findOppositions(state.jd, others, earth.el, 730, 1)
    .slice(0, 6)
    .map((o) => ({ label: `${o.name} at opposition`, jd: o.jd, dist: o.dist }));

  const all = [...conj, ...opp].sort((a, b) => a.jd - b.jd).slice(0, 10);
  renderEvents(el['events-panel'], all, state.jd);
}

/** Refresh everything that depends on the selected body. */
function refreshSelection() {
  const body = bodyById(state.selectedId);
  renderBodyList(el['body-list'], state.selectedId, BODIES);
  renderInfo(el['info-panel'], body, state.jd, bodyById('earth').el);

  const loops = drawRetroPlot(el['retro-canvas'], body, state.jd, bodyById('earth').el);
  el['retro-note'].textContent = body && body.el
    ? (loops === 0
      ? 'No retrograde in this window — the loop appears when Earth overtakes an outer planet.'
      : `${loops} retrograde loop${loops === 1 ? '' : 's'} in this window.`)
    : 'The Sun does not appear to move backwards.';
}

/** Push the current state out to every readout. */
function refreshReadouts() {
  el['date-readout'].textContent = formatDate(state.jd);
  el['jd-readout'].textContent = `JD ${state.jd.toFixed(2)}`;
  el['speed-readout'].textContent = formatSpeed(daysPerSecond());
  el['compression-readout'].textContent =
    state.settings.compression >= 0.995 ? 'true scale' : state.settings.compression.toFixed(2);
  el['size-readout'].textContent = state.settings.trueSizes
    ? 'true' : state.settings.sizeScale.toFixed(3);
  el['moon-readout'].textContent = state.settings.moonSpread.toFixed(2);
  el['play-btn'].textContent = state.playing ? 'Pause' : 'Play';

  const d = jdToDate(state.jd);
  const iso = d.toISOString().slice(0, 10);
  if (el['date-input'].value !== iso) el['date-input'].value = iso;

  el.statusbar.textContent =
    `${BODIES.length} bodies · ${PLANETS.reduce((n, p) => n + (p.moons ? p.moons.length : 0), 0)} moons · ` +
    `${state.followId ? 'following ' + state.followId : 'free camera'} · ` +
    (state.reducedMotion ? 'reduced motion' : 'click a planet, press ? for keys');
}

/** Build the display-toggle chips. */
function buildToggles() {
  el.toggles.innerHTML = TOGGLES.map((t) => `
    <button class="toggle" type="button" data-toggle="${t.key}"
            aria-pressed="${!!state.settings[t.key]}">${t.label}</button>`).join('');

  el.toggles.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-toggle]');
    if (!btn) return;
    const key = btn.dataset.toggle;
    state.settings[key] = !state.settings[key];
    btn.setAttribute('aria-pressed', String(state.settings[key]));
    if (key === 'showTrails' && !state.settings[key]) resetTrails();
    save();
    refreshReadouts();
  });
}

/** Wire every control to the state. */
function wireControls() {
  el['play-btn'].addEventListener('click', () => {
    state.playing = !state.playing;
    refreshReadouts();
  });

  el['step-back'].addEventListener('click', () => { state.jd -= 30; resetTrails(); });
  el['step-fwd'].addEventListener('click', () => { state.jd += 30; resetTrails(); });

  el['now-btn'].addEventListener('click', () => {
    state.jd = dateToJD(new Date());
    resetTrails();
    refreshReadouts();
  });

  el.speed.addEventListener('input', () => {
    state.speedExp = parseFloat(el.speed.value);
    refreshReadouts();
    save();
  });

  el['date-input'].addEventListener('change', () => {
    const v = el['date-input'].value;
    if (!v) return;
    const d = new Date(`${v}T12:00:00Z`);
    if (isNaN(d.getTime())) return;
    state.jd = dateToJD(d);
    resetTrails();
    refreshReadouts();
  });

  el.compression.addEventListener('input', () => {
    state.settings.compression = parseFloat(el.compression.value);
    refreshReadouts();
    save();
  });

  el['size-scale'].addEventListener('input', () => {
    state.settings.sizeScale = parseFloat(el['size-scale'].value);
    refreshReadouts();
    save();
  });

  el['moon-spread'].addEventListener('input', () => {
    state.settings.moonSpread = parseFloat(el['moon-spread'].value);
    refreshReadouts();
    save();
  });

  el['body-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-body]');
    if (!btn) return;
    selectBody(btn.dataset.body);
  });

  // Help overlay.
  el['help-close'].addEventListener('click', () => { el['help-overlay'].hidden = true; });
  el['help-overlay'].addEventListener('click', (e) => {
    if (e.target === el['help-overlay']) el['help-overlay'].hidden = true;
  });
}

/** Select a body, optionally pointing the camera at it. */
function selectBody(id, follow = false) {
  if (!bodyById(id)) return;
  state.selectedId = id;
  if (follow) state.followId = id;
  refreshSelection();
  refreshReadouts();
  save();
}

/** Centre the camera on a body and pull in close enough to see it. */
function focusBody(id) {
  const built = scene.build(state.jd);
  const d = built.drawables.find((x) => x.id === id);
  if (!d) return;
  camera.target = { ...d.pos };
  camera.distance = clamp(d.radius * 22, camera.minDistance, camera.maxDistance);
  state.followId = id;
  refreshReadouts();
}

/** Drag to orbit, wheel or pinch to zoom, click to select. */
function wirePointer() {
  let dragging = false;
  let moved = false;
  let lastX = 0, lastY = 0;
  let pinchDist = 0;
  const pointers = new Map();

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two fingers: pinch to zoom.
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) zoomCamera(camera, pinchDist / dist);
      pinchDist = dist;
      moved = true;
      return;
    }

    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;

    if (e.shiftKey) {
      // Shift-drag pans the target across the screen plane.
      const speed = camera.distance * 0.0016;
      camera.target.x -= dx * speed;
      camera.target.y += dy * speed;
    } else {
      orbitCamera(camera, dx * 0.006, dy * 0.006);
    }
    state.followId = null;
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0) {
      dragging = false;
      // The camera moved; remember where it came to rest.
      save();
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // A click that did not drag selects whatever is under it.
  canvas.addEventListener('click', (e) => {
    if (moved) return;
    const rect = canvas.getBoundingClientRect();
    const hit = renderer.pick(state.items, e.clientX - rect.left, e.clientY - rect.top);
    if (hit) selectBody(hit.d.id);
  });

  // Double-click both selects and flies the camera in.
  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    const hit = renderer.pick(state.items, e.clientX - rect.left, e.clientY - rect.top);
    if (hit) { selectBody(hit.d.id); focusBody(hit.d.id); }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomCamera(camera, e.deltaY > 0 ? 1.12 : 1 / 1.12);
    state.followId = null;
    saveThrottled();
  }, { passive: false });
}

/** Keyboard shortcuts. */
function wireKeys() {
  window.addEventListener('keydown', (e) => {
    // Never hijack typing in a field.
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const key = e.key.toLowerCase();
    let handled = true;

    switch (key) {
      case ' ':
        state.playing = !state.playing;
        break;
      case 'arrowleft':
        state.jd -= 30; resetTrails(); break;
      case 'arrowright':
        state.jd += 30; resetTrails(); break;
      case '+': case '=':
        state.speedExp = clamp(state.speedExp + 0.25, -3, 5.5);
        el.speed.value = String(state.speedExp);
        break;
      case '-': case '_':
        state.speedExp = clamp(state.speedExp - 0.25, -3, 5.5);
        el.speed.value = String(state.speedExp);
        break;
      case 'n':
        state.jd = dateToJD(new Date()); resetTrails(); break;
      case 'f':
        if (state.selectedId) focusBody(state.selectedId);
        break;
      case 'r':
        camera.yaw = 0.9; camera.pitch = 0.55; camera.distance = 12;
        camera.target = { x: 0, y: 0, z: 0 };
        state.followId = null;
        break;
      case 'o': case 'l': case 'm': {
        const map = { o: 'showOrbits', l: 'showLabels', m: 'showMoons' };
        const k = map[key];
        state.settings[k] = !state.settings[k];
        const chip = el.toggles.querySelector(`[data-toggle="${k}"]`);
        if (chip) chip.setAttribute('aria-pressed', String(state.settings[k]));
        break;
      }
      case 'p':
        screenshot();
        break;
      case '?': case '/':
        el['help-overlay'].hidden = !el['help-overlay'].hidden;
        break;
      case 'escape':
        el['help-overlay'].hidden = true;
        handled = false;
        break;
      default:
        // Digits pick a body: 0 is the Sun, 1-9 the planets.
        if (/^[0-9]$/.test(key)) {
          const body = BODIES[key === '0' ? 0 : parseInt(key, 10)];
          if (body) selectBody(body.id);
        } else {
          handled = false;
        }
    }

    if (handled) {
      e.preventDefault();
      refreshReadouts();
      save();
    }
  });
}

/** Save the current frame as a PNG. */
function screenshot() {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solar-system-${jdToDate(state.jd).toISOString().slice(0, 10)}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

/** One frame of the simulation. */
let lastTime = 0;
let eventTimer = 0;

function frame(time) {
  const dt = lastTime ? Math.min(0.1, (time - lastTime) / 1000) : 0;
  lastTime = time;

  if (state.playing) state.jd += daysPerSecond() * dt;

  const built = scene.build(state.jd);

  // Keep the camera glued to whatever we are following.
  if (state.followId) {
    const d = built.drawables.find((x) => x.id === state.followId);
    if (d) camera.target = { ...d.pos };
  }

  recordTrails(built);

  state.items = renderer.draw({
    scene: built,
    camera,
    settings: state.settings,
    selectedId: state.selectedId,
    trails: state.trails,
    // Frozen under reduced motion, so the stars do not shimmer.
    now: state.reducedMotion ? 0 : time / 1000
  });

  // The event scan is the most expensive thing here, so it runs
  // on a timer rather than every single frame.
  eventTimer += dt;
  if (eventTimer > 2) {
    eventTimer = 0;
    refreshEvents();
    refreshSelection();
  }

  refreshReadouts();
  requestAnimationFrame(frame);
}

/** Boot everything. */
function init() {
  canvas = $('space');
  renderer = new Renderer(canvas);
  camera = makeCamera({ distance: 12, pitch: 0.55, yaw: 0.9 });
  scene = new Scene(state.settings);

  for (const id of ['body-list', 'info-panel', 'events-panel', 'retro-canvas',
    'retro-note', 'toggles', 'statusbar', 'date-readout', 'jd-readout',
    'speed', 'speed-readout', 'compression', 'compression-readout',
    'size-scale', 'size-readout', 'moon-spread', 'moon-readout',
    'play-btn', 'step-back', 'step-fwd', 'now-btn', 'date-input',
    'help-overlay', 'help-close']) {
    el[id] = $(id);
  }

  state.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  load();

  // Push the loaded state back into the controls.
  el.speed.value = String(state.speedExp);
  el.compression.value = String(state.settings.compression);
  el['size-scale'].value = String(state.settings.sizeScale);
  el['moon-spread'].value = String(state.settings.moonSpread);

  buildToggles();
  wireControls();
  wirePointer();
  wireKeys();

  window.addEventListener('resize', () => renderer.resize());

  refreshSelection();
  refreshEvents();
  refreshReadouts();

  // Under reduced motion, start paused rather than animating.
  if (state.reducedMotion) state.playing = false;

  // Persist on a first visit too, so a reload restores whatever
  // the camera was doing instead of snapping back to the default.
  save();

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
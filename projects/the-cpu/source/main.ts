import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { getNode } from './arch/model';
import { createDie } from './cpu/die';
import {
  CORE_COUNT_OPTIONS,
  DEFAULT_CORE_COUNT,
  dieMetrics,
  parseCoreCount,
  setActiveCoreCount,
  type CoreCount
} from './cpu/layout';
import { createFollow } from './interaction/follow';
import { createSelection } from './interaction/selection';
import { createIntro } from './intro/cinematic';
import { createCameraRig } from './scene/camera';
import { createEnvMap, createLights } from './scene/lights';
import { Simulator } from './sim';
import { COLORS, DIE, type ViewStyle } from './theme';
import { bindChrome } from './ui/chrome';
import { bindEducation } from './ui/education';
import { bindInspector } from './ui/inspector';
import { bindNarration } from './ui/narration';
import { bindSimControls } from './ui/sim-controls';
import { bindStats } from './ui/stats';
import { bindTracker } from './ui/tracker';
import { bindViewStyle } from './ui/view-style';
import { bindVizModes } from './ui/viz-modes';
import { LabRuntime } from './lab/runtime';
import { bindLabPanel } from './ui/lab-panel';

const canvas = document.getElementById('viewport') as HTMLCanvasElement | null;
const veil = document.getElementById('intro-veil');
const app = document.getElementById('app');

if (!canvas || !veil || !app) {
  throw new Error('The CPU viewport failed to mount.');
}

const params = new URLSearchParams(window.location.search);
const coreCount: CoreCount = parseCoreCount(params.get('cores'));
setActiveCoreCount(coreCount);
const metrics = dieMetrics(coreCount);
const frameScale = Math.max(metrics.width, metrics.depth) / DIE.width;

const initialView: ViewStyle =
  params.get('view') === 'cinematic' || params.get('view') === '3d' ? 'cinematic' : 'floorplan';

const isCoarse =
  window.matchMedia('(max-width: 720px)').matches ||
  window.matchMedia('(pointer: coarse)').matches;
const maxPixelRatio = isCoarse ? 1.25 : 2;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const chrome = bindChrome();
const inspector = bindInspector();
const tracker = bindTracker();
const narration = bindNarration();
const education = bindEducation();
const vizModes = bindVizModes('die');
const viewStyleUi = bindViewStyle(initialView);
const sim = new Simulator(coreCount);
const lab = new LabRuntime(sim);
sim.afterTick = () => lab.afterCycle();
const labUi = bindLabPanel(sim, lab);
const simUi = bindSimControls(sim);
const statsUi = bindStats();
let savedSpeed: 0.25 | 1 | 4 | 16 | 64 | null = null;
let viewStyle: ViewStyle = initialView;

const coreSelect = document.getElementById('core-count') as HTMLSelectElement | null;
if (coreSelect) {
  coreSelect.innerHTML = '';
  for (const n of CORE_COUNT_OPTIONS) {
    const opt = document.createElement('option');
    opt.value = String(n);
    opt.textContent = String(n);
    if (n === coreCount) opt.selected = true;
    coreSelect.appendChild(opt);
  }
  coreSelect.addEventListener('change', () => {
    const next = parseCoreCount(coreSelect.value);
    const url = new URL(window.location.href);
    if (next === DEFAULT_CORE_COUNT) url.searchParams.delete('cores');
    else url.searchParams.set('cores', String(next));
    window.location.assign(url.toString());
  });
}

RectAreaLightUniformsLib.init();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isCoarse,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = viewStyle === 'floorplan' ? 1.05 : 1.12;
renderer.shadowMap.enabled = !isCoarse && viewStyle === 'cinematic';
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(COLORS.background, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.background);
scene.fog = viewStyle === 'cinematic'
  ? new THREE.FogExp2(COLORS.background, 0.014 / Math.sqrt(frameScale))
  : null;

const envMap = createEnvMap(renderer);
scene.environment = envMap;

createLights(scene);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(28 * frameScale, 64),
  new THREE.MeshStandardMaterial({
    color: 0x050607,
    metalness: 0.55,
    roughness: 0.72,
    envMapIntensity: 0.25
  })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;
ground.visible = viewStyle === 'cinematic';
scene.add(ground);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
{
  const ctx = shadowCanvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
}
const shadowTex = new THREE.CanvasTexture(shadowCanvas);
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(16 * frameScale, 16 * frameScale),
  new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9
  })
);
contact.rotation.x = -Math.PI / 2;
contact.position.y = -0.035;
contact.visible = viewStyle === 'cinematic';
scene.add(contact);

const die = createDie(coreCount, {
  densityScale: isCoarse ? 0.55 : 1,
  labelContainer: app,
  viewStyle
});
scene.add(die.group);
vizModes.onChange((mode) => die.setVizMode(mode));

const rig = createCameraRig(canvas, window.innerWidth, window.innerHeight, {
  frameScale,
  viewStyle,
  dieWidth: die.dieWidth,
  dieDepth: die.dieDepth
});
if (viewStyle === 'floorplan') {
  rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
}

const follow = createFollow({ arch: die.arch, rig, viewStyle });
const followBtn = document.getElementById('btn-follow') as HTMLButtonElement | null;
const learnBtn = document.getElementById('btn-learn') as HTMLButtonElement | null;

const intro = createIntro({ die, rig, veil, reducedMotion, viewStyle });

function coreIndexFromSelection(nodeId: string | null): number | null {
  if (!nodeId?.startsWith('core-')) return null;
  const idx = Number(nodeId.split('-')[1]);
  return Number.isFinite(idx) ? idx : null;
}

function syncFollowButton(): void {
  if (!followBtn) return;
  followBtn.classList.toggle('active', follow.enabled);
  followBtn.textContent = follow.enabled ? 'Following' : 'Follow';
}

function applyViewStyle(next: ViewStyle): void {
  viewStyle = next;
  die.setViewStyle(next);
  follow.setViewStyle(next);
  rig.setViewStyle(next);
  ground.visible = next === 'cinematic';
  contact.visible = next === 'cinematic';
  scene.fog = next === 'cinematic'
    ? new THREE.FogExp2(COLORS.background, 0.014 / Math.sqrt(frameScale))
    : null;
  renderer.shadowMap.enabled = !isCoarse && next === 'cinematic';
  renderer.toneMappingExposure = next === 'floorplan' ? 1.05 : 1.12;
  die.group.rotation.y = 0;
  if (next === 'floorplan') {
    rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
  } else {
    rig.reset();
  }
  const hint = document.getElementById('hint');
  if (hint) {
    hint.textContent =
      next === 'floorplan'
        ? 'scroll to zoom · drag to pan · L learn · F follow · Space pauses'
        : 'drag to orbit · scroll to zoom · L learn · F follow · Space pauses';
  }
  const url = new URL(window.location.href);
  if (next === 'floorplan') url.searchParams.delete('view');
  else url.searchParams.set('view', 'cinematic');
  window.history.replaceState({}, '', url.toString());
}

viewStyleUi.onChange((style) => {
  applyViewStyle(style);
});

const selection = createSelection({
  getCamera: () => rig.camera,
  canvas,
  root: die.group,
  arch: die.arch,
  onChange(state) {
    die.setSelection(state.nodeId, state.hoveredId);
    die.pathways.setHighlight(state.nodeId ? selection.relatedLinkIds() : null);
    const node = state.nodeId ? getNode(die.arch, state.nodeId) ?? null : null;
    const snap = sim.snapshot();
    const live = state.nodeId ? snap.nodePayload[state.nodeId] : null;
    const coreIdx = coreIndexFromSelection(state.nodeId);
    const core = coreIdx !== null ? snap.cores[coreIdx] : null;
    inspector.show(node, live ? `Now: ${live}.` : core?.lastExplain ?? null);

    if (coreIdx !== null) {
      follow.setCore(coreIdx);
      tracker.show(core, follow.opId);
    } else if (!follow.enabled) {
      tracker.clear();
      follow.setCore(null);
    }
  }
});

education.onStep((_lesson, step) => {
  if (step.focusNodeId) selection.select(step.focusNodeId);
  if (step.slowMotion) {
    if (savedSpeed === null) savedSpeed = sim.controls.speed;
    sim.setSpeed(0.25);
    sim.setPlaying(true);
  } else if (savedSpeed !== null) {
    sim.setSpeed(savedSpeed);
  }
});

education.onClose(() => {
  if (savedSpeed !== null) {
    sim.setSpeed(savedSpeed);
    savedSpeed = null;
  }
  learnBtn?.classList.remove('active');
});

learnBtn?.addEventListener('click', () => {
  if (education.visible()) {
    education.close();
    return;
  }
  learnBtn.classList.add('active');
  education.open('journey');
});

let pointerDown: { x: number; y: number } | null = null;
let selectionEnabled = false;
let simRunning = false;

chrome.show();
chrome.setSkipVisible(true);
chrome.onSkip(() => intro.skip());
chrome.onReset(() => {
  follow.setEnabled(false);
  syncFollowButton();
  die.group.rotation.y = 0;
  selection.select(null);
  tracker.clear();
  if (viewStyle === 'floorplan') rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
  else rig.reset();
});

followBtn?.addEventListener('click', () => {
  const coreIdx = follow.coreId ?? coreIndexFromSelection(selection.state.nodeId) ?? 0;
  if (!follow.enabled) {
    selection.select(`core-${coreIdx}`);
    follow.setCore(coreIdx);
    follow.setEnabled(true);
  } else {
    follow.setEnabled(false);
    if (viewStyle === 'floorplan') rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
    else rig.reset();
  }
  syncFollowButton();
});

intro.onComplete(() => {
  selectionEnabled = true;
  simRunning = true;
  chrome.setSkipVisible(false);
  if (followBtn) followBtn.hidden = false;
  if (learnBtn) learnBtn.hidden = false;
  const vizEl = document.getElementById('viz-modes');
  if (vizEl) vizEl.hidden = false;
  const viewEl = document.getElementById('view-style');
  if (viewEl) viewEl.hidden = false;
  chrome.setHintVisible(true);
  const hint = document.getElementById('hint');
  if (hint) {
    hint.textContent =
      viewStyle === 'floorplan'
        ? `scroll to zoom · drag to pan · ${coreCount} cores · L learn · F follow`
        : coreCount > 4
          ? `cores · viz · L learn · F follow · Space pauses`
          : 'viz modes below · L learn · F follow · Space pauses';
  }
  window.setTimeout(() => chrome.setHintVisible(false), 5500);
  document.getElementById('sim-bar')?.classList.add('visible');
  const statsBar = document.getElementById('stats-bar');
  if (statsBar) statsBar.hidden = false;
});

canvas.addEventListener('pointerdown', (event) => {
  canvas.focus();
  pointerDown = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener('pointermove', (event) => {
  if (!selectionEnabled || intro.active) return;
  const id = selection.pick(event.clientX, event.clientY);
  selection.hover(id);
  canvas.style.cursor = id ? 'pointer' : '';
});

canvas.addEventListener('pointerup', (event) => {
  if (!selectionEnabled || intro.active || !pointerDown) return;
  const dx = event.clientX - pointerDown.x;
  const dy = event.clientY - pointerDown.y;
  pointerDown = null;
  if (dx * dx + dy * dy > 36) return;
  selection.select(selection.pick(event.clientX, event.clientY));
});

canvas.addEventListener('pointerleave', () => {
  selection.hover(null);
  canvas.style.cursor = '';
});

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) {
    return;
  }

  if (intro.active && (event.code === 'Escape' || event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    intro.skip();
    return;
  }

  if (!intro.active && event.code === 'Space') {
    event.preventDefault();
    sim.setPlaying(!sim.controls.playing);
    return;
  }

  if (!intro.active && event.code === 'KeyF') {
    event.preventDefault();
    followBtn?.click();
    return;
  }

  if (!intro.active && event.code === 'KeyL') {
    event.preventDefault();
    learnBtn?.click();
    return;
  }

  if (event.code === 'Escape') {
    event.preventDefault();
    if (education.visible()) {
      education.close();
    } else if (follow.enabled) {
      follow.setEnabled(false);
      syncFollowButton();
      if (viewStyle === 'floorplan') rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
      else rig.reset();
    } else if (selection.state.nodeId) {
      selection.select(null);
      tracker.clear();
    }
    return;
  }

  if (event.code === 'KeyR' && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    follow.setEnabled(false);
    syncFollowButton();
    die.group.rotation.y = 0;
    selection.select(null);
    tracker.clear();
    if (viewStyle === 'floorplan') rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
    else rig.reset();
  }

  if (!intro.active && event.code === 'Period') {
    event.preventDefault();
    sim.setPlaying(false);
    sim.step(1);
  }

  if (!intro.active && event.code >= 'Digit1' && event.code <= 'Digit9') {
    const idx = Number(event.code.slice(5)) - 1;
    if (idx < coreCount) {
      selection.select(`core-${idx}`);
      follow.setCore(idx);
    }
  }
});

function onResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  rig.perspective.aspect = w / h;
  rig.perspective.updateProjectionMatrix();
  if (viewStyle === 'floorplan') {
    // Preserve zoom; rebuild frustum around current die
    const z = rig.orthographic.zoom;
    rig.fitToDie(die.dieWidth, die.dieDepth, 0.8);
    rig.orthographic.zoom = z;
    rig.orthographic.updateProjectionMatrix();
  }
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));
  die.labels?.setSize(w, h);
  die.signals.setSize(w, h);
}

window.addEventListener('resize', onResize);

const timer = new THREE.Timer();
let idleTime = 0;
let uiAccum = 0;

function frame(): void {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  idleTime += dt;

  intro.update(dt);

  if (!intro.active && simRunning) {
    sim.update(dt);
    const snap = sim.snapshot();
    die.applySimActivity(snap.nodeActivity);
    die.applyPayloads(snap.nodePayload);
    const focusCore = follow.coreId ?? coreIndexFromSelection(selection.state.nodeId);
    die.applySignals(snap.signals, focusCore);

    // Auto-highlight stays quiet in floorplan — pulses carry the live traffic.
    // In cinematic, soft-highlight active links when nothing is selected.
    if (!selection.state.nodeId) {
      if (viewStyle === 'cinematic') {
        const activeLinks = [...new Set(snap.signals.map((s) => s.linkId))];
        die.pathways.setHighlight(activeLinks.length ? activeLinks : null);
      } else {
        die.pathways.setHighlight(null);
      }
    }

    const trackCore = follow.coreId ?? coreIndexFromSelection(selection.state.nodeId);
    if (trackCore !== null) {
      const core = snap.cores[trackCore];
      tracker.show(core, follow.opId);
      if (follow.enabled) follow.track(core.inFlight, trackCore);
    }
    narration.sync(snap, trackCore);
    if (selection.state.nodeId) {
      const node = getNode(die.arch, selection.state.nodeId) ?? null;
      const live = snap.nodePayload[selection.state.nodeId];
      const core = trackCore !== null ? snap.cores[trackCore] : null;
      inspector.show(node, live ? `Now: ${live}.` : core?.lastExplain ?? null);
    }

    follow.update(dt);

    uiAccum += dt;
    if (uiAccum > 0.15) {
      uiAccum = 0;
      const retired = snap.stats.retired;
      simUi.sync(snap.controls, snap.cycle, retired);
      statsUi.sync(snap);
      labUi.sync();
    }

    // Idle sway only in cinematic mode
    if (viewStyle === 'cinematic' && !selection.state.nodeId && !follow.enabled) {
      die.group.rotation.y = Math.sin(idleTime * 0.08) * 0.028;
    }
    die.circuits.setPulsePhase(idleTime);
  } else if (intro.active) {
    die.circuits.setPulsePhase(idleTime * 0.4);
    const breath = 0.88 + Math.sin(idleTime * 0.65) * 0.12;
    die.setAllRegionsAlive(breath);
  }

  if (viewStyle === 'floorplan') {
    die.setLabelZoom(rig.orthographic.zoom);
  }

  if (!follow.enabled) rig.controls.update();
  renderer.render(scene, rig.camera);
  die.labels?.render(scene, rig.camera);
  die.signals.render(scene, rig.camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
canvas.tabIndex = 0;

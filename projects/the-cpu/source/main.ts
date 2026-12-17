import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { getNode } from './arch/model';
import { createDie } from './cpu/die';
import { createSelection } from './interaction/selection';
import { createIntro } from './intro/cinematic';
import { createCameraRig } from './scene/camera';
import { createEnvMap, createLights } from './scene/lights';
import { Simulator } from './sim';
import { COLORS } from './theme';
import { bindChrome } from './ui/chrome';
import { bindInspector } from './ui/inspector';
import { bindSimControls } from './ui/sim-controls';

const canvas = document.getElementById('viewport') as HTMLCanvasElement | null;
const veil = document.getElementById('intro-veil');

if (!canvas || !veil) {
  throw new Error('The CPU viewport failed to mount.');
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const chrome = bindChrome();
const inspector = bindInspector();
const sim = new Simulator(4);
const simUi = bindSimControls(sim);

RectAreaLightUniformsLib.init();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(COLORS.background, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.background);
scene.fog = new THREE.FogExp2(COLORS.background, 0.014);

const envMap = createEnvMap(renderer);
scene.environment = envMap;

createLights(scene);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(28, 64),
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
  new THREE.PlaneGeometry(16, 16),
  new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9
  })
);
contact.rotation.x = -Math.PI / 2;
contact.position.y = -0.035;
scene.add(contact);

const die = createDie();
scene.add(die.group);

const rig = createCameraRig(canvas, window.innerWidth, window.innerHeight);

const intro = createIntro({ die, rig, veil, reducedMotion });

const selection = createSelection({
  camera: rig.camera,
  canvas,
  root: die.group,
  arch: die.arch,
  onChange(state) {
    die.setSelection(state.nodeId, state.hoveredId);
    die.pathways.setHighlight(state.nodeId ? selection.relatedLinkIds() : null);
    const node = state.nodeId ? getNode(die.arch, state.nodeId) ?? null : null;
    inspector.show(node);
    // Enrich inspector with live sim line when a core component is selected
    if (node && state.nodeId?.startsWith('core-')) {
      const coreIdx = Number(state.nodeId.split('-')[1]);
      const core = sim.snapshot().cores[coreIdx];
      if (core?.lastRetired) {
        const body = document.getElementById('inspector-body');
        if (body) {
          body.textContent = `${node.description} Last retired: ${core.lastRetired}.`;
        }
      }
    }
  }
});

let pointerDown: { x: number; y: number } | null = null;
let selectionEnabled = false;
let simRunning = false;

chrome.show();
chrome.setSkipVisible(true);
chrome.onSkip(() => intro.skip());
chrome.onReset(() => {
  die.group.rotation.y = 0;
  selection.select(null);
  rig.reset();
});

intro.onComplete(() => {
  selectionEnabled = true;
  simRunning = true;
  chrome.setSkipVisible(false);
  chrome.setHintVisible(true);
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = 'sim is live · click a block · Space pauses';
  window.setTimeout(() => chrome.setHintVisible(false), 5500);
  const bar = document.getElementById('sim-bar');
  bar?.classList.add('visible');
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
  const id = selection.pick(event.clientX, event.clientY);
  selection.select(id);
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

  if (event.code === 'Escape' && selection.state.nodeId) {
    event.preventDefault();
    selection.select(null);
    return;
  }

  if (event.code === 'KeyR' && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    die.group.rotation.y = 0;
    selection.select(null);
    rig.reset();
  }

  if (!intro.active && event.code === 'Period') {
    event.preventDefault();
    sim.setPlaying(false);
    sim.step(1);
  }

  if (!intro.active && event.code >= 'Digit1' && event.code <= 'Digit4') {
    const idx = Number(event.code.slice(5)) - 1;
    selection.select(`core-${idx}`);
  }
});

function onResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  rig.camera.aspect = w / h;
  rig.camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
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
    die.applySignals(snap.signals);

    // Soft pathway glow under traveling pulses; selection still owns highlight
    if (!selection.state.nodeId) {
      const activeLinks = [...new Set(snap.signals.map((s) => s.linkId))];
      die.pathways.setHighlight(activeLinks.length ? activeLinks : null);
    }

    uiAccum += dt;
    if (uiAccum > 0.15) {
      uiAccum = 0;
      const retired = snap.cores.reduce((n, c) => n + c.retired, 0);
      simUi.sync(snap.controls, snap.cycle, retired);
    }

    if (!selection.state.nodeId) {
      die.group.rotation.y = Math.sin(idleTime * 0.08) * 0.028;
    }
    die.circuits.setPulsePhase(idleTime);
  } else if (intro.active) {
    die.circuits.setPulsePhase(idleTime * 0.4);
    const breath = 0.88 + Math.sin(idleTime * 0.65) * 0.12;
    die.setAllRegionsAlive(breath);
  }

  rig.controls.update();
  renderer.render(scene, rig.camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
canvas.tabIndex = 0;

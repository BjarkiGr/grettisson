import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { createDie } from './cpu/die';
import { createIntro } from './intro/cinematic';
import { createCameraRig } from './scene/camera';
import { createEnvMap, createLights } from './scene/lights';
import { COLORS } from './theme';
import { bindChrome } from './ui/chrome';

const canvas = document.getElementById('viewport') as HTMLCanvasElement | null;
const veil = document.getElementById('intro-veil');

if (!canvas || !veil) {
  throw new Error('The CPU viewport failed to mount.');
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const chrome = bindChrome();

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

// Soft radial contact shadow (no hard elliptical edge)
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

chrome.show();
chrome.setSkipVisible(true);
chrome.onSkip(() => intro.skip());
chrome.onReset(() => {
  die.group.rotation.y = 0;
  rig.reset();
});

intro.onComplete(() => {
  chrome.setSkipVisible(false);
  chrome.setHintVisible(true);
  window.setTimeout(() => chrome.setHintVisible(false), 4500);
});

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;

  if (intro.active && (event.code === 'Escape' || event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    intro.skip();
    return;
  }

  if (event.code === 'KeyR' && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    die.group.rotation.y = 0;
    rig.reset();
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

function frame(): void {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  idleTime += dt;

  intro.update(dt);

  if (!intro.active) {
    die.group.rotation.y = Math.sin(idleTime * 0.08) * 0.028;
    die.circuits.setPulsePhase(idleTime);
    const breath = 0.88 + Math.sin(idleTime * 0.65) * 0.12;
    die.setAllRegionsAlive(breath);
  } else {
    die.circuits.setPulsePhase(idleTime * 0.4);
  }

  rig.controls.update();
  renderer.render(scene, rig.camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

canvas.addEventListener('pointerdown', () => canvas.focus());
canvas.tabIndex = 0;

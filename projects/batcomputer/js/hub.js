import { COMPONENTS, LABS, componentById } from './catalog.js';
import { mountChrome } from './chrome.js';
import { powerOn, getMachine, bindMonitor } from './runtime.js';

mountChrome('hub');

const board = document.getElementById('batboard');
const inspector = document.getElementById('inspector');
const powerBtn = document.getElementById('power-on');
const powerPanel = document.getElementById('power-panel');
const labGrid = document.getElementById('lab-grid');
const zoomIn = document.getElementById('zoom-in');
const zoomOut = document.getElementById('zoom-out');
const zoomReset = document.getElementById('zoom-reset');

let selectedId = 'cpu';
let scale = 1;
let panX = 0;
let panY = 0;
let dragging = false;
let lastX = 0;
let lastY = 0;

function applyTransform() {
  const stage = document.getElementById('board-stage');
  if (stage) stage.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function renderInspector(component) {
  const machine = window.__batMachine;
  const live = machine?.powered;
  inspector.innerHTML = `
    <p class="kicker">${component.wayne}</p>
    <h2>${component.name}</h2>
    <dl class="state-grid">
      <div><dt>Simulation state</dt><dd>${live ? 'Active' : 'Offline'}</dd></div>
      <div><dt>Virtual machine</dt><dd>${live ? `Stage ${machine.system.stage}` : 'Ready'}</dd></div>
      <div><dt>Fidelity</dt><dd>WAYNE-32 architectural model</dd></div>
    </dl>
    <h3>Basic</h3>
    <p>${component.purpose}</p>
    <h3>Technical</h3>
    <p>${component.technical}</p>
    <h3>Engineering</h3>
    <p>${component.engineering}</p>
    <div class="inspector-links">
      <a class="primary-link" href="${component.href}">Open laboratory</a>
      ${component.exhibit ? `<a href="${component.exhibit}">${component.exhibitLabel}</a>` : ''}
    </div>
  `;
}

function selectComponent(id) {
  selectedId = id;
  const component = componentById(id);
  board.querySelectorAll('[data-component]').forEach((node) => {
    node.classList.toggle('selected', node.getAttribute('data-component') === id);
  });
  renderInspector(component);
}

board.addEventListener('click', (event) => {
  const target = event.target.closest('[data-component]');
  if (!target) return;
  selectComponent(target.getAttribute('data-component'));
});

board.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target.closest('[data-component]');
  if (!target) return;
  event.preventDefault();
  selectComponent(target.getAttribute('data-component'));
});

powerBtn.addEventListener('click', async () => {
  powerPanel.hidden = false;
  powerPanel.focus();
  const machine = await powerOn();
  window.__batMachine = machine;
  machine.runUntilDesktop();
  document.getElementById('power-title').textContent = machine.fault ? 'BATCOMPUTER fault' : 'BATCOMPUTER is running';
  document.getElementById('power-copy').textContent = machine.fault
    ? machine.fault
    : 'WAYNE BIOS executed on WAYNE-32, loaded GOTHAM OS from BATVAULT, and the kernel drew the desktop into the BAT-VISION framebuffer.';
  selectComponent(selectedId);
});

document.getElementById('power-close').addEventListener('click', () => {
  powerPanel.hidden = true;
  powerBtn.focus();
});

zoomIn.addEventListener('click', () => {
  scale = Math.min(2.4, scale + 0.2);
  applyTransform();
});
zoomOut.addEventListener('click', () => {
  scale = Math.max(0.7, scale - 0.2);
  applyTransform();
});
zoomReset.addEventListener('click', () => {
  scale = 1;
  panX = 0;
  panY = 0;
  applyTransform();
});

const viewport = document.getElementById('board-viewport');
viewport.addEventListener('pointerdown', (event) => {
  if (event.target.closest('[data-component]')) return;
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  panX += event.clientX - lastX;
  panY += event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  applyTransform();
});
viewport.addEventListener('pointerup', () => {
  dragging = false;
});
viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  scale = Math.min(2.4, Math.max(0.7, scale + (event.deltaY < 0 ? 0.08 : -0.08)));
  applyTransform();
}, { passive: false });

labGrid.innerHTML = LABS.map((lab) => `
  <a class="card" href="${lab.href}">
    <span class="tag ${lab.status === 'live' ? 'live' : ''}">${lab.status === 'live' ? 'Live exhibit' : lab.status === 'overview' ? 'Overview' : `Milestone ${lab.milestone}`}</span>
    <h3>${lab.title}</h3>
    <p>${lab.summary}</p>
  </a>
`).join('');

selectComponent(selectedId);
bindMonitor(document.getElementById('monitor'));
getMachine().then((machine) => { window.__batMachine = machine; });

export { COMPONENTS };

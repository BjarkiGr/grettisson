import { COMPONENTS, LABS, componentById } from './catalog.js';
import { mountChrome } from './chrome.js';
import { VERSION_LABEL } from './version.js';
import { powerOn, shutdown, getMachine, bindMonitor, bindDashboard, bindDiagnostics, bindPowerControls, bindHardReset } from './runtime.js';
import { renderArchitecture } from './visual.js';

mountChrome('hub');
document.querySelectorAll('[data-bat-version]').forEach((node) => {
  node.textContent = VERSION_LABEL;
});

const board = document.getElementById('batboard');
const inspector = document.getElementById('inspector');
const powerBtn = document.getElementById('power-on');
const shutdownBtn = document.getElementById('power-off');
const shutdownPanelBtn = document.getElementById('power-off-panel');
const hardResetBtn = document.getElementById('hard-reset');
const hardResetPanelBtn = document.getElementById('hard-reset-panel');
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
let signalFilter = 'all';

function applyTransform() {
  const stage = document.getElementById('board-stage');
  if (stage) stage.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function labHref(component) {
  if (component.id === 'cpu') return '/projects/batcomputer/cpu-lab/';
  if (component.id === 'ssd') return '/projects/batcomputer/component/?id=batvault';
  if (component.id === 'motherboard' || component.id === 'system-bus') return '/projects/batcomputer/component/?id=batboard';
  return component.href;
}

function inspectId(component) {
  if (component.id === 'ssd') return 'batvault';
  if (component.id === 'motherboard' || component.id === 'system-bus') return 'batboard';
  return component.id;
}

async function renderInspector(component) {
  const machine = window.__batMachine;
  const live = machine?.state?.powered;
  let inspect = null;
  if (live) {
    try { inspect = await machine.inspect(inspectId(component)); } catch { inspect = null; }
  }
  const status = !live ? 'Offline' : (inspect?.live?.status && inspect.live.status !== 'Offline' ? inspect.live.status : 'Active');
  inspector.innerHTML = `
    <p class="kicker">${component.wayne}</p>
    <h2>${component.name}</h2>
    <dl class="state-grid">
      <div><dt>Simulation state</dt><dd>${status}</dd></div>
      <div><dt>Virtual machine</dt><dd>${live ? `Stage ${machine.state.stage}` : 'Ready'}</dd></div>
      <div><dt>Component ID</dt><dd>${inspect?.definition?.id || inspectId(component)}</dd></div>
    </dl>
    <div class="inspector-visual">${renderArchitecture(inspectId(component), inspect || { definition: { id: inspectId(component), name: component.name, config: {} }, live: {} })}</div>
    <h3>Basic</h3>
    <p>${component.purpose}</p>
    <h3>Technical</h3>
    <p>${component.technical}</p>
    <h3>Engineering</h3>
    <p>${component.engineering}</p>
    ${inspect ? `<h3>Live configuration</h3><pre class="trace">${JSON.stringify(inspect.definition?.config || {}, null, 2)}</pre>` : ''}
    <div class="inspector-links">
      <a class="primary-link" href="${labHref(component)}">Open component visual</a>
      <a href="${labHref(component)}" data-lab-popup="${component.id}">Open in a popup</a>
      ${component.exhibit ? `<a href="${component.exhibit}">${component.exhibitLabel}</a>` : ''}
    </div>
  `;
  inspector.querySelector('[data-lab-popup]')?.addEventListener('click', (event) => {
    event.preventDefault();
    window.open(labHref(component), `bat-lab-${component.id}`, 'popup=yes,width=1100,height=820');
  });
}

function selectComponent(id) {
  selectedId = id;
  const component = componentById(id);
  board.querySelectorAll('[data-component]').forEach((node) => {
    node.classList.toggle('selected', node.getAttribute('data-component') === id);
  });
  renderInspector(component);
}

function highlightActivity(machine) {
  const last = machine.devices?.last;
  board.querySelectorAll('[data-component]').forEach((node) => node.classList.remove('busy'));
  board.querySelectorAll('[data-trace]').forEach((node) => {
    node.classList.toggle('hot', false);
    const kind = node.getAttribute('data-kind');
    node.style.opacity = signalFilter === 'all' || signalFilter === kind ? '1' : '0.18';
  });
  if (!last || !machine.state.powered) return;
  const dest = last.dest === 'batvault' ? 'ssd' : last.dest;
  board.querySelector(`[data-component="${dest}"]`)?.classList.add('busy');
  board.querySelector(`[data-component="${last.source}"]`)?.classList.add('busy');
  board.querySelectorAll(`[data-from="${last.source}"], [data-to="${dest}"]`).forEach((node) => {
    if (signalFilter === 'all' || node.getAttribute('data-kind') === signalFilter) node.classList.add('hot');
  });
}

board.addEventListener('click', (event) => {
  const trace = event.target.closest('[data-trace]');
  if (trace) {
    inspector.innerHTML = `
      <p class="kicker">BATBOARD connection</p>
      <h2>${trace.getAttribute('data-trace')}</h2>
      <p>${trace.getAttribute('data-from')} → ${trace.getAttribute('data-to')}</p>
      <p>Signal class: ${trace.getAttribute('data-kind')}</p>
    `;
    return;
  }
  const target = event.target.closest('[data-component]');
  if (!target) return;
  selectComponent(target.getAttribute('data-component'));
});

board.addEventListener('dblclick', (event) => {
  const target = event.target.closest('[data-component]');
  if (!target) return;
  const component = componentById(target.getAttribute('data-component'));
  window.open(labHref(component), `bat-lab-${component.id}`, 'popup=yes,width=1100,height=820');
});

board.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target.closest('[data-component]');
  if (!target) return;
  event.preventDefault();
  selectComponent(target.getAttribute('data-component'));
});

function setBoardPowerLabel(live) {
  document.querySelector('#batboard .silk:nth-of-type(2)')?.replaceChildren(
    document.createTextNode(live ? 'REV A · LIVE' : 'REV A · OFFLINE')
  );
}

function showPowerPanel(title, copy) {
  powerPanel.hidden = false;
  powerPanel.focus();
  document.getElementById('power-title').textContent = title;
  document.getElementById('power-copy').textContent = copy;
}

async function startMachine() {
  showPowerPanel('Starting BATCOMPUTER', 'POWER ON resets WAYNE-32 and executes WAYNE BIOS from ROM.');
  const machine = await powerOn();
  window.__batMachine = machine;
  showPowerPanel(
    machine.state.fault ? 'BATCOMPUTER fault' : 'BATCOMPUTER is running',
    machine.state.fault
      ? machine.state.fault
      : 'WAYNE BIOS executed on WAYNE-32, loaded GOTHAM OS from BATVAULT, and the kernel drew the desktop into the BAT-VISION framebuffer.'
  );
  setBoardPowerLabel(!machine.state.fault);
  selectComponent(selectedId);
}

async function stopMachine() {
  const machine = await shutdown();
  window.__batMachine = machine;
  showPowerPanel('BATCOMPUTER is off', 'The machine is powered down. BATVAULT files stay on disk. Press POWER ON to boot again.');
  setBoardPowerLabel(false);
  selectComponent(selectedId);
}

powerBtn.addEventListener('click', startMachine);
shutdownBtn.addEventListener('click', stopMachine);
shutdownPanelBtn.addEventListener('click', stopMachine);
bindHardReset(hardResetBtn, (machine) => {
  window.__batMachine = machine;
  showPowerPanel('BATCOMPUTER was hard reset', 'Local cache and BATVAULT files were cleared. WAYNE BIOS booted a fresh machine.');
  setBoardPowerLabel(!machine.state.fault);
  selectComponent(selectedId);
});
bindHardReset(hardResetPanelBtn, (machine) => {
  window.__batMachine = machine;
  showPowerPanel('BATCOMPUTER was hard reset', 'Local cache and BATVAULT files were cleared. WAYNE BIOS booted a fresh machine.');
  setBoardPowerLabel(!machine.state.fault);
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

document.querySelectorAll('[data-filter]').forEach((button) => {
  button.addEventListener('click', () => {
    signalFilter = button.getAttribute('data-filter');
    if (window.__batMachine) highlightActivity(window.__batMachine);
  });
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

const componentGrid = document.getElementById('component-grid');
if (componentGrid) {
  componentGrid.innerHTML = COMPONENTS.map((component) => `
    <a class="card" href="${labHref(component)}">
      <span class="tag live">Component visual</span>
      <h3>${component.name}</h3>
      <p>${component.wayne}. ${component.purpose}</p>
    </a>
  `).join('');
}

labGrid.innerHTML = LABS.map((lab) => `
  <a class="card" href="${lab.href}">
    <span class="tag ${lab.status === 'live' ? 'live' : ''}">${lab.status === 'live' ? 'Live exhibit' : lab.status === 'overview' ? 'Overview' : `Milestone ${lab.milestone}`}</span>
    <h3>${lab.title}</h3>
    <p>${lab.summary}</p>
  </a>
`).join('');

document.getElementById('preset')?.addEventListener('change', (event) => {
  getMachine().then((machine) => machine.configure({ preset: event.target.value }));
});

selectComponent(selectedId);
bindMonitor(document.getElementById('monitor'));
getMachine().then((machine) => {
  let lastLab = '';
  machine.on?.('cpu-state', () => {});
  const watchLab = () => {
    const request = machine.state?.labRequest || machine.state?.os?.labRequest || '';
    if (!request || request === lastLab) return;
    lastLab = request;
    const href = request === 'cpu' ? '/projects/batcomputer/cpu-lab/' : `/projects/batcomputer/component/?id=${encodeURIComponent(request)}`;
    window.open(href, 'bat-component');
  };
  setInterval(watchLab, 400);
});
bindDiagnostics(document.getElementById('display-diag'));
bindPowerControls({
  onButton: powerBtn,
  offButton: shutdownBtn,
  onPowered: () => {
    shutdownPanelBtn.disabled = false;
    setBoardPowerLabel(true);
  },
  onOffline: () => {
    shutdownPanelBtn.disabled = true;
    setBoardPowerLabel(false);
  }
});
bindPowerControls({ offButton: shutdownPanelBtn });
getMachine().then((machine) => {
  window.__batMachine = machine;
  if (machine.state.powered) {
    powerPanel.hidden = false;
    document.getElementById('power-title').textContent = 'BATCOMPUTER is running';
    document.getElementById('power-copy').textContent = 'The shared machine stayed powered while this page attached.';
    setBoardPowerLabel(true);
    selectComponent(selectedId);
  }
  machine.on('CPU_STATE_CHANGED', () => {
    highlightActivity(machine);
    selectComponent(selectedId);
  });
});
bindDashboard(document.getElementById('perf-dash'));

export { COMPONENTS };

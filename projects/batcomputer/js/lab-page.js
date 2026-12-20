import { labById } from './catalog.js';
import { mountChrome } from './chrome.js';
import { getMachine, powerOn, shutdown, bindMonitor, bindDiagnostics, bindPowerControls, bindHardReset } from './runtime.js';
import { renderArchitecture, renderConnections, renderInspector } from './visual.js';
import { COMPONENTS, componentById } from '../engine/manifest.js';

const params = new URLSearchParams(location.search);
const queryId = params.get('id');
const id = document.body.dataset.lab;
const lab = labById(id)
  || (id === 'cpu-lab' ? { id: 'cpu-lab', title: 'WAYNE-32 laboratory', summary: 'Live WAYNE-32 fetch, decode, ALU, and the 16 architectural registers.' } : null)
  || (id === 'components' ? { id: 'components', title: 'Component visuals', summary: 'Every installed component, drawn from the running machine.' } : null)
  || (queryId || id === 'component' ? { id: 'component', title: queryId || 'Component', summary: 'Live component laboratory.' } : null);
mountChrome(id === 'component' || id === 'components' ? 'components' : id);

const LAB_COMPONENT = {
  gpu: 'gpu',
  display: 'display-controller',
  monitor: 'monitor',
  memory: 'ram',
  motherboard: 'batboard',
  storage: 'batvault',
  audio: 'audio',
  network: 'network',
  thermal: 'power',
  os: 'system',
  logic: 'cpu',
  silicon: 'cpu',
  'cpu-lab': 'cpu',
  hardware: 'batboard',
  architecture: 'batboard',
  component: queryId,
  components: queryId
};

const ALIASES = { ssd: 'batvault', motherboard: 'batboard', 'system-bus': 'batboard' };
const componentId = ALIASES[LAB_COMPONENT[id] || queryId || 'system'] || LAB_COMPONENT[id] || queryId || 'system';
const root = document.getElementById('lab-root');

function visualHref(itemId) {
  return `/projects/batcomputer/component/?id=${encodeURIComponent(itemId)}`;
}

function pickerHtml(selected) {
  return `<div class="component-picker">${COMPONENTS.map((item) =>
    `<a class="${item.id === selected ? 'current' : ''}" href="${visualHref(item.id)}">${item.name}</a>`
  ).join('')}</div>`;
}

if (!root) {
  /* no root */
} else if (id === 'components') {
  root.innerHTML = `
    <p class="kicker">Wayne Enterprises · Advanced Systems Division</p>
    <h1>Component visuals</h1>
    <p class="lede">Each drawing is the installed virtual hardware. POWER ON, then open a component to watch live registers, buffers, and connections.</p>
    <div class="board-toolbar">
      <button type="button" id="lab-power" data-off-label="POWER ON BATCOMPUTER" data-on-label="BATCOMPUTER IS ON">POWER ON BATCOMPUTER</button>
      <button type="button" class="shutdown-btn" id="lab-shutdown" disabled>SHUTDOWN</button>
      <button type="button" class="reset-btn" id="lab-hard-reset">HARD RESET</button>
      <a class="primary-link" href="/projects/batcomputer/guide/">Open the user guide</a>
    </div>
    <div id="gallery" class="visual-gallery"></div>
  `;
  document.getElementById('lab-power').addEventListener('click', async () => {
    await powerOn();
    paintGallery();
  });
  document.getElementById('lab-shutdown').addEventListener('click', async () => {
    await shutdown();
    paintGallery();
  });
  bindPowerControls({
    onButton: document.getElementById('lab-power'),
    offButton: document.getElementById('lab-shutdown')
  });
  bindHardReset(document.getElementById('lab-hard-reset'), paintGallery);
  async function paintGallery() {
    const machine = await getMachine();
    const host = document.getElementById('gallery');
    const cards = [];
    for (const item of COMPONENTS) {
      let inspect = { definition: item, live: {}, connections: [] };
      if (machine.state.powered) {
        try { inspect = await machine.inspect(item.id); } catch { inspect = { definition: item, live: {}, connections: [] }; }
      }
      cards.push(`
        <a class="visual-card" href="${visualHref(item.id)}">
          <p class="kicker">${item.type}</p>
          <h2>${item.name}</h2>
          ${renderArchitecture(item.id, inspect)}
        </a>
      `);
    }
    host.innerHTML = cards.join('');
  }
  paintGallery();
} else if (!lab && !queryId) {
  root.innerHTML = '<p>Unknown laboratory.</p>';
} else {
  const def = componentById(componentId);
  root.innerHTML = `
    <p class="kicker">Wayne Enterprises · Advanced Systems Division</p>
    <h1>${id === 'component' ? (def?.name || componentId) : (lab?.title || def?.name || componentId)}</h1>
    <p class="lede">${id === 'component' ? `${def?.name || componentId} laboratory. This drawing reads the running simulation.` : (lab?.summary || 'This laboratory inspects the live virtual component.')}</p>
    ${pickerHtml(componentId)}
    <div class="board-toolbar">
      <button type="button" id="lab-power" data-off-label="POWER ON BATCOMPUTER" data-on-label="BATCOMPUTER IS ON">POWER ON BATCOMPUTER</button>
      <button type="button" class="shutdown-btn" id="lab-shutdown" disabled>SHUTDOWN</button>
      <button type="button" class="reset-btn" id="lab-hard-reset">HARD RESET</button>
      <button type="button" data-view="architecture">Architecture</button>
      <button type="button" data-view="internal">Internal</button>
      <button type="button" data-view="connections">Connections</button>
      <button type="button" data-view="status">Live status</button>
      <button type="button" data-view="inspect">Inspector</button>
      <a href="/projects/batcomputer/components/">All component visuals</a>
    </div>
    <canvas id="monitor" class="monitor" ${['monitor', 'display', 'gpu', 'os'].includes(id) ? '' : 'hidden'}></canvas>
    <div id="display-diag" ${['monitor', 'display', 'gpu', 'os'].includes(id) ? '' : 'hidden'}></div>
    <section class="panel" id="arch-view"></section>
    <section class="panel">
      <h2>Explanation</h2>
      <p>${def ? `${def.name} is a ${def.type} component. Capabilities: ${(def.capabilities || []).join(', ')}.` : 'Select a component from BATBOARD.'}</p>
      <p>The drawing and inspector read the running simulation. JSON remains available as the advanced technical view.</p>
      <p><a href="/projects/batcomputer/">Return to BATBOARD</a> · <a href="/projects/batcomputer/guide/">User guide</a></p>
    </section>
  `;
  bindMonitor(document.getElementById('monitor'));
  bindDiagnostics(document.getElementById('display-diag'));
  let view = 'architecture';
  root.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      view = button.getAttribute('data-view');
      refresh();
    });
  });
  document.getElementById('lab-power').addEventListener('click', async () => {
    await powerOn();
    refresh();
  });
  document.getElementById('lab-shutdown').addEventListener('click', async () => {
    await shutdown();
    refresh();
  });
  bindPowerControls({
    onButton: document.getElementById('lab-power'),
    offButton: document.getElementById('lab-shutdown')
  });
  bindHardReset(document.getElementById('lab-hard-reset'), refresh);
  async function refresh() {
    const machine = await getMachine();
    const host = document.getElementById('arch-view');
    let inspect = { definition: def || { id: componentId, name: componentId, config: {} }, live: {}, connections: [] };
    if (machine.state.powered) {
      inspect = await machine.inspect(componentId);
    }
    if (view === 'connections') host.innerHTML = `<h2>Connections</h2>${renderConnections(inspect)}`;
    else if (view === 'inspect') host.innerHTML = `<h2>Inspector</h2>${renderInspector(inspect)}`;
    else if (view === 'status') {
      host.innerHTML = machine.state.powered
        ? `<h2>Live status</h2>${renderInspector(inspect)}`
        : '<p>BATCOMPUTER is offline. POWER ON to read live status. The architecture drawing stays available.</p>';
    } else {
      const heading = view === 'internal' ? 'Internal view' : 'Architecture view';
      const offline = machine.state.powered ? '' : '<p class="muted">BATCOMPUTER is offline. This drawing uses the installed configuration. POWER ON to fill it with live values.</p>';
      host.innerHTML = `<h2>${heading}</h2>${offline}${renderArchitecture(componentId, inspect)}`;
    }
    host.querySelectorAll('[data-region]').forEach((node) => {
      node.addEventListener('click', () => {
        host.insertAdjacentHTML('beforeend', `<p class="muted">Selected region ${node.getAttribute('data-region')} on ${inspect.definition?.id}.</p>`);
      });
    });
  }
  setInterval(refresh, 500);
  refresh();
}

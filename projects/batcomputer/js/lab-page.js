import { labById } from './catalog.js';
import { mountChrome } from './chrome.js';
import { getMachine, powerOn, bindMonitor } from './runtime.js';
import { renderArchitecture, renderConnections, renderInspector } from './visual.js';
import { componentById } from '../engine/manifest.js';

const params = new URLSearchParams(location.search);
const queryId = params.get('id');
const id = document.body.dataset.lab;
const lab = labById(id)
  || (id === 'cpu-lab' ? { id: 'cpu-lab', title: 'WAYNE-32 laboratory', summary: 'Live WAYNE-32 fetch, decode, ALU, and the 16 architectural registers.' } : null)
  || (queryId || id === 'component' ? { id: 'component', title: queryId || 'Component', summary: 'Live component laboratory.' } : null);
mountChrome(id === 'component' ? 'hardware' : id);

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
  component: queryId
};

const componentId = LAB_COMPONENT[id] || queryId || 'system';
const root = document.getElementById('lab-root');

if (!root) {
  /* no root */
} else if (!lab && !queryId) {
  root.innerHTML = '<p>Unknown laboratory.</p>';
} else {
  const def = componentById(componentId);
  root.innerHTML = `
    <p class="kicker">Wayne Enterprises · Advanced Systems Division</p>
    <h1>${lab?.title || def?.name || componentId}</h1>
    <p class="lede">${lab?.summary || 'This laboratory inspects the live virtual component.'}</p>
    <div class="board-toolbar">
      <button type="button" id="lab-power">POWER ON BATCOMPUTER</button>
      <button type="button" data-view="architecture">Architecture</button>
      <button type="button" data-view="internal">Internal</button>
      <button type="button" data-view="connections">Connections</button>
      <button type="button" data-view="status">Live status</button>
      <button type="button" data-view="inspect">Inspector</button>
    </div>
    <canvas id="monitor" class="monitor" ${['monitor', 'display', 'gpu', 'os'].includes(id) ? '' : 'hidden'}></canvas>
    <section class="panel" id="arch-view"></section>
    <section class="panel">
      <h2>Explanation</h2>
      <p>${def ? `${def.name} is a ${def.type} component. Capabilities: ${(def.capabilities || []).join(', ')}.` : 'Select a component from BATBOARD.'}</p>
      <p>The drawing and inspector read the running simulation. JSON remains available as the advanced technical view.</p>
      <p><a href="/projects/batcomputer/">Return to BATBOARD</a></p>
    </section>
  `;
  bindMonitor(document.getElementById('monitor'));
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
  async function refresh() {
    const machine = await getMachine();
    const host = document.getElementById('arch-view');
    if (!machine.state.powered) {
      host.innerHTML = '<p>BATCOMPUTER is offline. POWER ON attaches to the shared machine and executes WAYNE BIOS if it is not already running.</p>';
      return;
    }
    const inspect = await machine.inspect(componentId);
    if (view === 'connections') host.innerHTML = `<h2>Connections</h2>${renderConnections(inspect)}`;
    else if (view === 'inspect') host.innerHTML = `<h2>Inspector</h2>${renderInspector(inspect)}`;
    else if (view === 'status') host.innerHTML = `<h2>Live status</h2>${renderInspector(inspect)}`;
    else host.innerHTML = `<h2>${view === 'internal' ? 'Internal view' : 'Architecture view'}</h2>${renderArchitecture(componentId, inspect)}`;
    host.querySelectorAll('[data-region]').forEach((node) => {
      node.addEventListener('click', () => {
        host.insertAdjacentHTML('beforeend', `<p class="muted">Selected region ${node.getAttribute('data-region')} on ${inspect.definition?.id}.</p>`);
      });
    });
  }
  setInterval(refresh, 500);
  refresh();
}

/** Live hardware drawings driven by the engine manifest and inspect data. */

const KIND_COLOR = {
  data: '#7ad7f0',
  address: '#c9a227',
  control: '#ffb020',
  power: '#c98a18',
  thermal: '#8fdfb0',
  clock: '#d7dde6'
};

export function hex(value) {
  return `0x${(value >>> 0).toString(16)}`;
}

export function renderArchitecture(id, inspect) {
  const live = inspect?.live || {};
  const def = inspect?.definition || { id, name: id, config: {} };
  if (id === 'cpu') return cpuView(live, def);
  if (id === 'gpu' || id === 'vram' || id === 'framebuffer') return gpuView(live, def, inspect);
  if (id === 'ram' || id === 'rom' || id === 'memory-controller') return memoryView(id, live, def);
  if (id === 'batvault' || id === 'ssd' || id === 'storage-controller') return storageView(live, def);
  if (id === 'power' || id === 'cooling' || id === 'fan' || id === 'thermal') return powerView(id, live, def);
  if (id === 'batboard' || id === 'motherboard' || id === 'address-bus' || id === 'data-bus' || id === 'control-bus' || id === 'bus-controller' || id === 'clock') {
    return busView(id, live, inspect);
  }
  return deviceView(id, live, def);
}

function frame(title, body, notes) {
  return `
    <svg class="hw-svg" viewBox="0 0 760 360" role="img" aria-label="${title}">
      <rect x="8" y="8" width="744" height="344" rx="12" class="hw-board"></rect>
      <text x="24" y="32" class="hw-silk">${title}</text>
      ${body}
    </svg>
    <p class="muted">${notes}</p>
  `;
}

function cpuView(live, def) {
  const regs = live.registers || Array(def.config?.registers || 16).fill(0);
  const cells = regs.map((value, i) => {
    const x = 28 + (i % 8) * 88;
    const y = 168 + Math.floor(i / 8) * 52;
    const active = live.current && !live.halted;
    return `<g class="hw-cell ${active ? 'active' : ''}" data-region="r${i}">
      <rect x="${x}" y="${y}" width="80" height="44" rx="4"></rect>
      <text x="${x + 8}" y="${y + 18}">r${i}</text>
      <text x="${x + 8}" y="${y + 34}">${hex(value)}</text>
    </g>`;
  }).join('');
  return frame('WAYNE-32 · SINGLE ARCHITECTURAL CORE', `
    <g class="hw-block ${live.halted ? '' : 'active'}" data-region="fetch">
      <rect x="28" y="52" width="150" height="90" rx="6"></rect>
      <text x="40" y="78">FETCH</text>
      <text x="40" y="100">PC ${hex(live.pc || 0)}</text>
      <text x="40" y="120">IR ${hex(live.ir || 0)}</text>
    </g>
    <g class="hw-block" data-region="decode">
      <rect x="198" y="52" width="150" height="90" rx="6"></rect>
      <text x="210" y="78">DECODE</text>
      <text x="210" y="100">${live.mode || 'offline'}</text>
      <text x="210" y="120">SP ${hex(live.sp || 0)}</text>
    </g>
    <g class="hw-block ${live.current ? 'active' : ''}" data-region="alu">
      <rect x="368" y="52" width="170" height="90" rx="6"></rect>
      <text x="380" y="78">ALU / EXECUTE</text>
      <text x="380" y="100">${live.current?.text || 'idle'}</text>
      <text x="380" y="120">FLAGS ${hex(live.flags || 0)}</text>
    </g>
    <g class="hw-block" data-region="bus">
      <rect x="558" y="52" width="170" height="90" rx="6"></rect>
      <text x="570" y="78">BATBOARD PORT</text>
      <text x="570" y="100">cycles ${live.cycles || 0}</text>
      <text x="570" y="120">retired ${live.retired || 0}</text>
    </g>
    ${cells}
  `, 'WAYNE-32 has one architectural core and the 16 general registers shown here. Cache banks are not part of this virtual CPU.');
}

function gpuView(live, def) {
  const width = def.config?.width || 320;
  const height = def.config?.height || 200;
  const vram = live.vram || def.config?.vram || def.config?.size || 0;
  const cmd = live.lastCommand ? JSON.stringify(live.lastCommand) : 'none';
  return frame('BAT-VISION', `
    <g class="hw-block ${live.queue ? 'active' : ''}" data-region="commands">
      <rect x="28" y="52" width="200" height="100" rx="6"></rect>
      <text x="40" y="78">COMMAND PROCESSOR</text>
      <text x="40" y="100">queue ${live.queue || 0}</text>
      <text x="40" y="120">frame ${live.frame || 0}</text>
    </g>
    <g class="hw-block" data-region="pipeline">
      <rect x="248" y="52" width="230" height="100" rx="6"></rect>
      <text x="260" y="78">RASTER PATH</text>
      <text x="260" y="100">${width}×${height} RGBA32</text>
      <text x="260" y="120">${cmd.slice(0, 28)}</text>
    </g>
    <g class="hw-block ${live.frame ? 'active' : ''}" data-region="vram">
      <rect x="498" y="52" width="230" height="100" rx="6"></rect>
      <text x="510" y="78">BAT-VRAM</text>
      <text x="510" y="100">${vram} bytes</text>
      <text x="510" y="120">front + back buffers</text>
    </g>
    <g class="hw-block" data-region="scanout">
      <rect x="28" y="176" width="700" height="140" rx="6"></rect>
      <text x="40" y="204">FRAMEBUFFER CONNECTION → DISPLAY CONTROLLER → BATMONITOR</text>
      <text x="40" y="228">The GPU writes the back buffer. PRESENT copies it to the front buffer.</text>
    </g>
  `, 'BAT-VISION is a command-driven 2D processor. It does not contain shader cores.');
}

function memoryView(id, live, def) {
  const size = live.size || def.config?.size || 0;
  const banks = 8;
  const cells = Array.from({ length: banks }, (_, i) => {
    const addr = (live.lastAddr || live.base || 0) + i * 16;
    const hot = live.lastAddr && Math.abs((live.lastAddr - (live.base || 0)) % banks) === i;
    return `<g class="hw-cell ${hot ? 'active' : ''}" data-region="bank-${i}">
      <rect x="${28 + i * 88}" y="170" width="80" height="120" rx="4"></rect>
      <text x="${36 + i * 88}" y="196">BANK ${i}</text>
      <text x="${36 + i * 88}" y="218">${hex(addr)}</text>
    </g>`;
  }).join('');
  return frame(def.name || id.toUpperCase(), `
    <g class="hw-block" data-region="decode">
      <rect x="28" y="52" width="220" height="96" rx="6"></rect>
      <text x="40" y="78">ADDRESS PATH</text>
      <text x="40" y="100">base ${hex(live.base || def.config?.base || 0)}</text>
      <text x="40" y="120">last ${hex(live.lastAddr || 0)}</text>
    </g>
    <g class="hw-block ${live.reads || live.writes ? 'active' : ''}" data-region="data">
      <rect x="268" y="52" width="220" height="96" rx="6"></rect>
      <text x="280" y="78">DATA PATH</text>
      <text x="280" y="100">reads ${live.reads || live.completed || 0}</text>
      <text x="280" y="120">writes ${live.writes || 0}</text>
    </g>
    <g class="hw-block" data-region="capacity">
      <rect x="508" y="52" width="220" height="96" rx="6"></rect>
      <text x="520" y="78">CAPACITY</text>
      <text x="520" y="100">${size} bytes</text>
      <text x="520" y="120">${id === 'rom' ? 'read-only' : 'configured size'}</text>
    </g>
    ${cells}
  `, 'Banks are a conceptual map of the actual byte array. The machine stores a flat address space of the configured size.');
}

function storageView(live, def) {
  const files = live.files || [];
  const activity = live.activity || [];
  const chips = Array.from({ length: 8 }, (_, i) => `
    <g class="hw-cell ${activity.length && i === activity.length % 8 ? 'active' : ''}" data-region="chip-${i}">
      <rect x="${28 + (i % 8) * 88}" y="176" width="80" height="70" rx="4"></rect>
      <text x="${36 + (i % 8) * 88}" y="216">NAND ${i}</text>
    </g>`).join('');
  return frame('BATVAULT', `
    <g class="hw-block ${live.busy ? 'active' : ''}" data-region="controller">
      <rect x="28" y="52" width="220" height="100" rx="6"></rect>
      <text x="40" y="78">STORAGE CONTROLLER</text>
      <text x="40" y="100">LBA ${live.lba || 0}</text>
      <text x="40" y="120">sector ${def.config?.sector || 512}</text>
    </g>
    <g class="hw-block" data-region="capacity">
      <rect x="268" y="52" width="220" height="100" rx="6"></rect>
      <text x="280" y="78">CAPACITY</text>
      <text x="280" y="100">${def.config?.capacity || 0} bytes</text>
      <text x="280" y="120">${Array.isArray(files) ? files.length : live.files || 0} files</text>
    </g>
    <g class="hw-block ${activity.length ? 'active' : ''}" data-region="activity">
      <rect x="508" y="52" width="220" height="100" rx="6"></rect>
      <text x="520" y="78">LAST ACCESS</text>
      <text x="520" y="100">${activity[activity.length - 1]?.detail || 'idle'}</text>
    </g>
    ${chips}
  `, 'NAND blocks are a visual grouping of the virtual disk. File and sector data come from BATVAULT.');
}

function powerView(id, live) {
  const temp = live.temperature ?? 0;
  const watts = live.power ?? 0;
  const cooler = live.cooler ?? 0;
  return frame(id.toUpperCase(), `
    <g class="hw-block ${live.powered === false ? '' : 'active'}" data-region="rails">
      <rect x="28" y="52" width="220" height="120" rx="6"></rect>
      <text x="40" y="78">POWER RAILS</text>
      <text x="40" y="100">${watts} W simulated</text>
      <text x="40" y="120">${live.throttled ? 'THROTTLED' : 'IN RANGE'}</text>
    </g>
    <g class="hw-block" data-region="thermal">
      <rect x="268" y="52" width="220" height="120" rx="6"></rect>
      <text x="280" y="78">THERMAL SENSOR</text>
      <text x="280" y="100">${temp} °C simulated</text>
      <text x="280" y="120">threshold 90</text>
    </g>
    <g class="hw-block ${cooler > 0 ? 'active' : ''}" data-region="cooler">
      <rect x="508" y="52" width="220" height="120" rx="6"></rect>
      <text x="520" y="78">COOLER SETTING</text>
      <text x="520" y="100">${cooler}</text>
      <text x="520" y="120">fan follows this value</text>
    </g>
    <path class="hw-trace power" d="M80 250 H680"></path>
    <text x="28" y="280" class="hw-silk">CPU · GPU · RAM RAILS FOLLOW THE SIMULATED POWER MODEL</text>
  `, 'Temperature, watts, and cooler values are the PowerThermal model. There is no separate physical fan device.');
}

function busView(id, live, inspect) {
  const last = inspect?.lastTransaction;
  return frame(id.toUpperCase(), `
    <g class="hw-block ${last ? 'active' : ''}" data-region="txn">
      <rect x="28" y="52" width="700" height="80" rx="6"></rect>
      <text x="40" y="82">LAST TRANSACTION</text>
      <text x="40" y="106">${last ? `${last.source} ${last.op} ${last.dest} @${hex(last.addr)} = ${last.result}` : 'idle'}</text>
    </g>
    <path class="hw-trace address" d="M40 180 H720"></path>
    <path class="hw-trace data" d="M40 220 H720"></path>
    <path class="hw-trace control" d="M40 260 H720"></path>
    <text x="40" y="172" class="hw-silk">ADDRESS</text>
    <text x="40" y="212" class="hw-silk">DATA</text>
    <text x="40" y="252" class="hw-silk">CONTROL</text>
    <text x="40" y="300">${live.transactions || 0} recorded transactions · cycle ${live.cycle || live.cycles || 0}</text>
  `, 'Address, data, and control are fields of each BATBOARD transaction, not separate physical wires.');
}

function deviceView(id, live, def) {
  const entries = Object.entries(live).filter(([key]) => !['config', 'inputs', 'outputs'].includes(key)).slice(0, 8);
  const rows = entries.map((entry, i) => `<text x="40" y="${80 + i * 24}">${entry[0]}: ${formatValue(entry[1])}</text>`).join('');
  return frame((def.name || id).toUpperCase(), `
    <g class="hw-block ${live.status === 'Active' ? 'active' : ''}" data-region="device">
      <rect x="28" y="52" width="700" height="250" rx="6"></rect>
      ${rows}
    </g>
  `, `${def.name || id} is drawn from its live inspect data and configured MMIO region ${def.mmio ? hex(def.mmio) : 'none'}.`);
}

function formatValue(value) {
  if (value == null) return '—';
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 80);
  return String(value);
}

export function renderConnections(inspect) {
  const rows = (inspect?.connections || []).map((item) =>
    `<li><span class="sig sig-${item.kind}">${item.kind}</span> ${item.label} · ${item.from} → ${item.to}</li>`
  ).join('');
  return `<ul class="conn-list">${rows || '<li>No recorded connections.</li>'}</ul>`;
}

export function renderInspector(inspect) {
  return `<pre class="trace">${JSON.stringify({
    id: inspect?.definition?.id,
    name: inspect?.definition?.name,
    config: inspect?.definition?.config,
    capabilities: inspect?.definition?.capabilities,
    mmio: inspect?.definition?.mmio,
    live: inspect?.live,
    lastTransaction: inspect?.lastTransaction
  }, null, 2)}</pre>`;
}

export { KIND_COLOR };

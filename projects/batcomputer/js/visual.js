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
  if (id === 'gpu' || id === 'vram' || id === 'framebuffer' || id === 'monitor' || id === 'display-controller') return gpuView(live, def, inspect, id);
  if (id === 'ram' || id === 'rom' || id === 'memory-controller') return memoryView(id, live, def);
  if (id === 'batvault' || id === 'ssd' || id === 'storage-controller') return storageView(live, def, id);
  if (id === 'power' || id === 'cooling' || id === 'fan' || id === 'thermal') return powerView(id, live, def);
  if (id === 'batboard' || id === 'motherboard' || id === 'address-bus' || id === 'data-bus' || id === 'control-bus' || id === 'bus-controller' || id === 'clock' || id === 'system-bus') {
    return busView(id, live, inspect);
  }
  if (id === 'keyboard') return keyboardView(live, def);
  if (id === 'mouse') return mouseView(live, def);
  if (id === 'timer') return timerView(live, def);
  if (id === 'irq') return irqView(live, def);
  if (id === 'dma') return dmaView(live, def);
  if (id === 'audio') return audioView(live, def);
  if (id === 'network') return networkView(live, def);
  if (id === 'system') return systemView(live, def);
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

function gpuView(live, def, inspect, id = 'gpu') {
  const width = def.config?.width || live.width || 320;
  const height = def.config?.height || live.height || 200;
  const vram = live.vram || live.size || def.config?.vram || def.config?.size || 524288;
  const cmd = live.lastCommand ? JSON.stringify(live.lastCommand) : 'none';
  const title = id === 'vram' ? 'BAT-VRAM' : id === 'monitor' ? 'BATMONITOR' : id === 'display-controller' ? 'DISPLAY CONTROLLER' : id === 'framebuffer' ? 'FRAMEBUFFER' : 'BAT-VISION';
  return frame(title, `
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

function storageView(live, def, id = 'batvault') {
  const files = live.files || [];
  const activity = live.activity || [];
  const chips = Array.from({ length: 8 }, (_, i) => `
    <g class="hw-cell ${activity.length && i === activity.length % 8 ? 'active' : ''}" data-region="chip-${i}">
      <rect x="${28 + (i % 8) * 88}" y="176" width="80" height="70" rx="4"></rect>
      <text x="${36 + (i % 8) * 88}" y="216">NAND ${i}</text>
    </g>`).join('');
  return frame(id === 'storage-controller' ? 'STORAGE CONTROLLER' : 'BATVAULT', `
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

function keyboardView(live, def) {
  const last = live.last ?? live.code ?? live.key ?? '—';
  const buffered = live.buffered ?? live.buffer ?? live.pending ?? 0;
  return frame('KEYBOARD CONTROLLER', `
    <g class="hw-block ${buffered ? 'active' : ''}" data-region="buffer">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">SCAN BUFFER</text>
      <text x="40" y="102">queued ${buffered}</text>
      <text x="40" y="124">last ${last}</text>
    </g>
    <g class="hw-block" data-region="irq">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">INTERRUPT</text>
      <text x="280" y="102">vector 1</text>
      <text x="280" y="124">MMIO ${hex(def.mmio || 0x00f01000)}</text>
    </g>
    <g class="hw-block" data-region="path">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">GOTHAM PATH</text>
      <text x="520" y="102">kernel polls buffer</text>
      <text x="520" y="124">guest uses KEY/READ</text>
    </g>
    <text x="28" y="210" class="hw-silk">VISITOR KEYS ENTER ONLY THROUGH THIS VIRTUAL DEVICE</text>
  `, 'The keyboard controller stores scan codes and raises IRQ 1. Guest programs never read the browser page directly.');
}

function mouseView(live, def) {
  return frame('MOUSE CONTROLLER', `
    <g class="hw-block ${live.buttons ? 'active' : ''}" data-region="pointer">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">POINTER</text>
      <text x="40" y="102">x ${live.x ?? 0}</text>
      <text x="40" y="124">y ${live.y ?? 0}</text>
    </g>
    <g class="hw-block" data-region="buttons">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">BUTTONS</text>
      <text x="280" y="102">${live.buttons ? 'pressed' : 'released'}</text>
      <text x="280" y="124">IRQ 2</text>
    </g>
    <g class="hw-block" data-region="mmio">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">MMIO</text>
      <text x="520" y="102">${hex(def.mmio || 0x00f02000)}</text>
      <text x="520" y="124">x, y, buttons</text>
    </g>
  `, 'GOTHAM OS reads mouse registers in the desktop loop and draws a white pointer pixel.');
}

function timerView(live, def) {
  return frame('SYSTEM TIMER', `
    <g class="hw-block ${live.enabled === false ? '' : 'active'}" data-region="ticks">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">TICK COUNTER</text>
      <text x="40" y="102">${live.ticks ?? 0}</text>
      <text x="40" y="124">period ${live.period ?? def.config?.period ?? 100}</text>
    </g>
    <g class="hw-block" data-region="irq">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">IRQ 0</text>
      <text x="280" y="102">${live.enabled === false ? 'stopped' : 'armed after stage 3'}</text>
      <text x="280" y="124">MMIO ${hex(def.mmio || 0x00f03000)}</text>
    </g>
    <g class="hw-block" data-region="kernel">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">KERNEL HANDLER</text>
      <text x="520" y="102">irq_timer</text>
      <text x="520" y="124">increments 0x38400</text>
    </g>
  `, 'The timer counts machine steps. BATScript sleep waits until this tick changes.');
}

function irqView(live, def) {
  return frame('INTERRUPT CONTROLLER', `
    <g class="hw-block ${live.pending ? 'active' : ''}" data-region="pending">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">PENDING</text>
      <text x="40" y="102">${hex(live.pending || 0)}</text>
      <text x="40" y="124">mask ${hex(live.mask || 0)}</text>
    </g>
    <g class="hw-block" data-region="vectors">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">VECTORS</text>
      <text x="280" y="102">0 timer · 1 key · 2 mouse</text>
      <text x="280" y="124">3 storage · 4 GPU · 5 other</text>
    </g>
    <g class="hw-block" data-region="cpu">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">WAYNE-32 DELIVERY</text>
      <text x="520" y="102">BIOS stubs at 0x100</text>
      <text x="520" y="124">MMIO ${hex(def.mmio || 0x00f07000)}</text>
    </g>
  `, 'The interrupt controller collects device requests and delivers them to WAYNE-32 when the interrupt flag allows it.');
}

function dmaView(live, def) {
  return frame('DMA CONTROLLER', `
    <g class="hw-block ${live.busy || live.jobs?.length ? 'active' : ''}" data-region="job">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">CURRENT JOB</text>
      <text x="40" y="102">src ${hex(live.src || 0)}</text>
      <text x="40" y="124">dst ${hex(live.dst || 0)}</text>
    </g>
    <g class="hw-block" data-region="chunk">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">TRANSFER</text>
      <text x="280" y="102">length ${live.len || 0}</text>
      <text x="280" y="124">${def.config?.chunk || 64} bytes per step</text>
    </g>
    <g class="hw-block" data-region="boot">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">BOOT USE</text>
      <text x="520" y="102">BIOS copies sector 0</text>
      <text x="520" y="124">MMIO ${hex(def.mmio || 0x00f08000)}</text>
    </g>
  `, 'DMA copies blocks of bytes without a CPU instruction per byte. WAYNE BIOS uses it during boot.');
}

function audioView(live, def) {
  return frame('AUDIO CONTROLLER', `
    <g class="hw-block ${live.last ? 'active' : ''}" data-region="tone">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">TONE REQUEST</text>
      <text x="40" y="102">freq ${live.last?.frequency || live.last?.freq || live.frequency || 0}</text>
      <text x="40" y="124">last ${live.last ? 'tone queued' : 'idle'}</text>
    </g>
    <g class="hw-block" data-region="mmio">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">MMIO</text>
      <text x="280" y="102">${hex(def.mmio || 0x00f05000)}</text>
      <text x="280" y="124">syscall 12 AUDIO</text>
    </g>
    <g class="hw-block" data-region="host">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">HOST PLAYBACK</text>
      <text x="520" y="102">starts after a gesture</text>
      <text x="520" y="124">educational tone model</text>
    </g>
  `, 'Guest programs request tones through GOTHAM OS. The browser plays them only after a visitor gesture.');
}

function networkView(live, def) {
  return frame('ISOLATED NETWORK ADAPTER', `
    <g class="hw-block ${live.tx || live.rx ? 'active' : ''}" data-region="queues">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">QUEUES</text>
      <text x="40" y="102">tx ${live.tx?.length ?? live.tx ?? 0}</text>
      <text x="40" y="124">rx ${live.rx?.length ?? live.rx ?? 0}</text>
    </g>
    <g class="hw-block" data-region="isolate">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">ISOLATION</text>
      <text x="280" y="102">internal loopback only</text>
      <text x="280" y="124">no public internet</text>
    </g>
    <g class="hw-block" data-region="mmio">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">MMIO</text>
      <text x="520" y="102">${hex(def.mmio || 0x00f06000)}</text>
      <text x="520" y="124">IRQ 5</text>
    </g>
  `, 'The adapter stays on an isolated internal network. Guest programs do not receive unrestricted internet access.');
}

function systemView(live, def) {
  return frame('SYSTEM CONTROL', `
    <g class="hw-block ${live.stage ? 'active' : ''}" data-region="stage">
      <rect x="28" y="52" width="220" height="110" rx="6"></rect>
      <text x="40" y="78">BOOT STAGE</text>
      <text x="40" y="102">${live.stage ?? 0}</text>
      <text x="40" y="124">0 reset · 4 desktop</text>
    </g>
    <g class="hw-block" data-region="irqflag">
      <rect x="268" y="52" width="220" height="110" rx="6"></rect>
      <text x="280" y="78">INTERRUPT ENABLE</text>
      <text x="280" y="102">offset 4</text>
      <text x="280" y="124">kernel writes 1 at stage 3</text>
    </g>
    <g class="hw-block" data-region="cycles">
      <rect x="508" y="52" width="220" height="110" rx="6"></rect>
      <text x="520" y="78">CYCLE READ</text>
      <text x="520" y="102">${live.cycles || 0}</text>
      <text x="520" y="124">MMIO ${hex(def.mmio || 0x00f0a000)}</text>
    </g>
  `, 'System control records the boot stage, enables interrupts, and exposes the CPU cycle count.');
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

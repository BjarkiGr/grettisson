/** Live hardware drawings driven by the engine manifest and inspect data. */

const KIND_COLOR = {
  data: '#7ad7f0',
  address: '#c9a227',
  control: '#ffb020',
  power: '#c98a18',
  thermal: '#8fdfb0',
  clock: '#d7dde6'
};

const GPU_OPS = [
  [1, 'CLEAR'], [2, 'PIXEL'], [3, 'LINE'], [4, 'RECT'], [5, 'FILL'],
  [6, 'TRI'], [7, 'FILLTRI'], [9, 'TEXT'], [10, 'GLYPH'], [11, 'PRESENT']
];

const IRQ_VECTORS = [
  [0, 'TIMER'], [1, 'KEY'], [2, 'MOUSE'], [3, 'DISK'], [4, 'GPU'], [5, 'OTHER']
];

export function hex(value) {
  return `0x${(value >>> 0).toString(16)}`;
}

export function renderArchitecture(id, inspect) {
  const live = inspect?.live || {};
  const def = inspect?.definition || { id, name: id, config: {} };
  const views = {
    cpu: cpuView,
    gpu: gpuView,
    vram: vramView,
    framebuffer: framebufferView,
    'display-controller': displayView,
    monitor: monitorView,
    ram: ramView,
    rom: romView,
    'memory-controller': memoryControllerView,
    batvault: storageView,
    ssd: storageView,
    'storage-controller': storageControllerView,
    batboard: boardView,
    motherboard: boardView,
    'system-bus': boardView,
    'address-bus': addressBusView,
    'data-bus': dataBusView,
    'control-bus': controlBusView,
    'bus-controller': busControllerView,
    clock: clockView,
    keyboard: keyboardView,
    mouse: mouseView,
    timer: timerView,
    irq: irqView,
    dma: dmaView,
    audio: audioView,
    network: networkView,
    power: powerView,
    cooling: coolingView,
    fan: fanView,
    thermal: thermalView,
    system: systemView
  };
  const draw = views[id] || deviceView;
  return draw(live, def, inspect, id);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function pins() {
  const marks = [];
  for (let i = 0; i < 18; i += 1) {
    const x = 48 + i * 48;
    marks.push(`<rect class="hw-pin" x="${x}" y="4" width="10" height="14" rx="1"></rect>`);
    marks.push(`<rect class="hw-pin" x="${x}" y="542" width="10" height="14" rx="1"></rect>`);
  }
  for (let i = 0; i < 10; i += 1) {
    const y = 48 + i * 46;
    marks.push(`<rect class="hw-pin" x="4" y="${y}" width="14" height="10" rx="1"></rect>`);
    marks.push(`<rect class="hw-pin" x="942" y="${y}" width="14" height="10" rx="1"></rect>`);
  }
  return marks.join('');
}

function die(title, body, notes) {
  return `
    <svg class="hw-svg" viewBox="0 0 960 560" role="img" aria-label="${esc(title)}">
      ${pins()}
      <rect x="22" y="22" width="916" height="516" rx="10" class="hw-package"></rect>
      <rect x="36" y="36" width="888" height="488" rx="6" class="hw-board"></rect>
      <text x="52" y="62" class="hw-silk">${esc(title)}</text>
      ${body}
    </svg>
    <p class="muted">${esc(notes)}</p>
  `;
}

function block(x, y, w, h, region, lines, active = false) {
  const text = lines.map((line, i) => `<text x="${x + 12}" y="${y + 24 + i * 18}">${esc(line)}</text>`).join('');
  return `<g class="hw-block ${active ? 'active' : ''}" data-region="${esc(region)}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"></rect>
    ${text}
  </g>`;
}

function cell(x, y, w, h, region, title, value, active = false) {
  return `<g class="hw-cell ${active ? 'active' : ''}" data-region="${esc(region)}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"></rect>
    <text x="${x + 8}" y="${y + 16}">${esc(title)}</text>
    <text x="${x + 8}" y="${y + 34}">${esc(value)}</text>
  </g>`;
}

function trace(kind, d) {
  return `<path class="hw-trace ${kind}" d="${d}"></path>`;
}

function flagsText(flags = 0) {
  return ['Z', 'N', 'C', 'V', 'I', 'S'].map((name, bit) => `${name}${(flags >> bit) & 1}`).join(' ');
}

function bytesText(bytes = []) {
  return bytes.slice(0, 16).map((byte) => (byte >>> 0).toString(16).padStart(2, '0')).join(' ');
}

function previewGrid(preview, x, y, w, h) {
  if (!preview?.pixels?.length) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="hw-screen"></rect>
      <text x="${x + 12}" y="${y + 24}">no presented frame</text>`;
  }
  const cw = w / preview.cols;
  const ch = h / preview.rows;
  const pixels = preview.pixels.map((rgb, i) => {
    const col = i % preview.cols;
    const row = Math.floor(i / preview.cols);
    return `<rect x="${x + col * cw}" y="${y + row * ch}" width="${cw + 0.15}" height="${ch + 0.15}" fill="rgb(${rgb[0]},${rgb[1]},${rgb[2]})"></rect>`;
  }).join('');
  return `<g data-region="preview">${pixels}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="hw-screen-edge"></rect></g>`;
}

function cpuView(live, def) {
  const regs = live.registers || Array(def.config?.registers || 16).fill(0);
  const cells = regs.map((value, i) => cell(
    52 + (i % 8) * 108,
    292 + Math.floor(i / 8) * 70,
    100,
    60,
    `r${i}`,
    `r${i}`,
    hex(value),
    live.current && ((live.ir >>> 22) & 15) === i
  )).join('');
  return die('WAYNE-32 · ONE CORE · 16 REGISTERS · 32-BIT ISA', `
    ${block(52, 80, 200, 88, 'fetch', ['FETCH', `PC ${hex(live.pc || 0)}`, `IR ${hex(live.ir || 0)}`], !live.halted)}
    ${block(268, 80, 200, 88, 'decode', ['DECODE', live.mode || 'offline', `SP ${hex(live.sp || 0)}`], !!live.mode)}
    ${block(484, 80, 200, 88, 'alu', ['ALU / EXECUTE', live.current?.text || 'idle', flagsText(live.flags || 0)], !!live.current)}
    ${block(700, 80, 208, 88, 'control', ['CONTROL', live.halted ? 'halted' : 'running', `IRQ ${live.irqPending ?? 'none'}`], live.irqPending != null)}
    ${trace('control', 'M252 124 H268')}
    ${trace('data', 'M468 124 H484')}
    ${trace('control', 'M684 124 H700')}
    ${block(52, 184, 416, 88, 'isa', ['INSTRUCTION SET', '39 opcodes · ADD through JNC', 'LOAD/STORE go through BATBOARD'])}
    ${block(484, 184, 424, 88, 'port', ['BATBOARD PORT', `cycles ${live.cycles || 0}`, `retired ${live.retired || 0}`], (live.cycles || 0) > 0)}
    ${trace('address', 'M260 272 V292')}
    <text x="52" y="284" class="hw-silk">REGISTER FILE · r0–r15</text>
    ${cells}
    <text x="52" y="500" class="hw-silk">NO CACHE BANKS · NO SECOND CORE · USER MODE STARTS AT 0x40000</text>
  `, 'This drawing is the installed WAYNE-32: one architectural core, 16 general registers, supervisor and user modes, and the flags Z N C V I S.');
}

function gpuView(live, def) {
  const slot = live.slot || [0, 0, 0, 0, 0, 0, 0];
  const ops = GPU_OPS.map((item, i) => cell(
    52 + (i % 5) * 172,
    292 + Math.floor(i / 5) * 70,
    160,
    60,
    `op-${item[0]}`,
    `OP ${item[0]}`,
    item[1],
    live.lastCommand?.op === item[0]
  )).join('');
  return die('BAT-VISION · COMMAND GPU · 320×200 RGBA32', `
    ${block(52, 80, 280, 96, 'mmio', ['MMIO COMMAND SLOT', `op ${slot[0]}  x ${slot[1]}  y ${slot[2]}`, `submit at offset 24 · ${hex(def.mmio || 0x00f00000)}`], !!slot[0])}
    ${block(348, 80, 280, 96, 'processor', ['COMMAND PROCESSOR', `queue ${live.queue || 0}`, live.lastCommand ? `last OP ${live.lastCommand.op}` : 'idle'], !!live.lastCommand)}
    ${block(644, 80, 264, 96, 'present', ['PRESENT / IRQ 4', `frame ${live.frame || 0}`, `last present ${live.lastPresent || 0}`], (live.frame || 0) > 0)}
    ${trace('control', 'M332 128 H348')}
    ${trace('data', 'M628 128 H644')}
    ${block(52, 192, 856, 80, 'buffers', ['BACK BUFFER → FRONT BUFFER', `${live.width || def.config?.width || 320}×${live.height || def.config?.height || 200} · ${live.frontBytes || 256000} bytes each`, `BAT-VRAM ${live.vram || def.config?.vram || 524288} bytes · hash ${live.hash || '--------'}`], (live.frame || 0) > 0)}
    <text x="52" y="284" class="hw-silk">INSTALLED COMMAND SET</text>
    ${ops}
    <text x="52" y="500" class="hw-silk">NO SHADER CORES · TEXT READS A RAM POINTER FROM SLOT WORD 6</text>
  `, 'BAT-VISION executes the command opcodes the kernel writes to GPU MMIO. PRESENT copies the back buffer to the front buffer.');
}

function vramView(live, def) {
  const size = live.size || live.vram || def.config?.size || 524288;
  const banks = Array.from({ length: 8 }, (_, i) => cell(
    52 + i * 108,
    292,
    100,
    70,
    `slice-${i}`,
    `SLICE ${i}`,
    `${Math.round(size / 8)} B`,
    (live.frame || 0) > 0 && i === ((live.frame || 0) % 8)
  )).join('');
  return die('BAT-VRAM · 512 KB PIXEL STORE', `
    ${block(52, 80, 280, 96, 'capacity', ['CAPACITY', `${size} bytes`, 'installed VRAM array'], size === 524288)}
    ${block(348, 80, 280, 96, 'owner', ['OWNER', 'BAT-VISION only', 'not a command processor'])}
    ${block(644, 80, 264, 96, 'frame', ['CURRENT FRAME', `${live.frame || 0}`, `${live.width || 320}×${live.height || 200}`], (live.frame || 0) > 0)}
    ${block(52, 192, 856, 80, 'use', ['WHAT IT HOLDS', 'GPU working store for the 320×200 RGBA path', 'front and back buffers are separate 256000-byte arrays'])}
    <text x="52" y="284" class="hw-silk">EIGHT EQUAL SLICES OF THE INSTALLED 524288-BYTE ARRAY</text>
    ${banks}
    <text x="52" y="500" class="hw-silk">THIS COMPONENT STORES PIXELS · IT DOES NOT DECODE GPU COMMANDS</text>
  `, 'BAT-VRAM is the 512 KB array attached to BAT-VISION. The slices are equal divisions of that installed size.');
}

function framebufferView(live, def) {
  return die('FRAMEBUFFER · FRONT AND BACK · 320×200×4', `
    ${block(52, 80, 280, 88, 'front', ['FRONT BUFFER', `${live.bytes || 256000} bytes`, `hash ${live.hash || '--------'}`], (live.frame || 0) > 0)}
    ${block(348, 80, 280, 88, 'back', ['BACK BUFFER', `${live.backBytes || 256000} bytes`, 'kernel draws here'])}
    ${block(644, 80, 264, 88, 'present', ['PRESENT', `frame ${live.frame || 0}`, 'opcode 11 copies back to front'], (live.frame || 0) > 0)}
    ${previewGrid(live.preview, 52, 188, 560, 280)}
    ${block(628, 188, 280, 280, 'format', ['FORMAT', `${live.width || def.config?.width || 320}×${live.height || def.config?.height || 200}`, 'RGBA32', '4 bytes per pixel', 'the monitor shows this front buffer'])}
  `, 'The preview is a sample of the live front buffer. PRESENT is the only copy from back to front.');
}

function displayView(live) {
  return die('DISPLAY CONTROLLER · SCANOUT FROM THE FRONT BUFFER', `
    ${block(52, 80, 280, 88, 'source', ['SOURCE', live.source || 'BAT-VISION front buffer', `frame ${live.frame || 0}`], (live.frame || 0) > 0)}
    ${block(348, 80, 280, 88, 'timing', ['SCANOUT', `${live.width || 320}×${live.height || 200}`, `last present ${live.lastPresent || 0}`])}
    ${block(644, 80, 264, 88, 'dest', ['DESTINATION', 'BATMONITOR', `hash ${live.hash || '--------'}`])}
    ${trace('data', 'M332 124 H348')}
    ${trace('data', 'M628 124 H644')}
    ${previewGrid(live.preview, 52, 188, 856, 280)}
  `, 'The display controller presents the BAT-VISION front buffer. It does not draw the desktop itself.');
}

function monitorView(live, def) {
  return die('BATMONITOR · 320×200 OUTPUT PANEL', `
    ${block(52, 80, 280, 80, 'panel', ['PANEL', `${live.width || def.config?.width || 320}×${live.height || def.config?.height || 200}`, `frame ${live.frame || 0}`], (live.frame || 0) > 0)}
    ${block(348, 80, 280, 80, 'input', ['INPUT', 'display controller scanout', `hash ${live.hash || '--------'}`])}
    ${block(644, 80, 264, 80, 'host', ['HOST PAGE', 'canvas copies these pixels', 'no HTML desktop overlay'])}
    ${previewGrid(live.preview, 180, 180, 600, 300)}
  `, 'BATMONITOR shows the presented framebuffer. The preview is sampled from that same front buffer.');
}

function ramView(live, def) {
  const window = live.window || { addr: live.base || def.config?.base || 0x10000, bytes: [] };
  const cells = (window.bytes || []).map((byte, i) => cell(
    52 + (i % 16) * 54,
    300 + Math.floor(i / 16) * 70,
    50,
    60,
    `byte-${i}`,
    hex((window.addr || 0) + i).slice(-4),
    (byte >>> 0).toString(16).padStart(2, '0'),
    i === 0
  )).join('');
  return die('RAM · 1 MB AT 0x10000', `
    ${block(52, 80, 280, 96, 'map', ['ADDRESS MAP', `base ${hex(live.base || def.config?.base || 0x10000)}`, `size ${live.size || def.config?.size || 1048576} bytes`])}
    ${block(348, 80, 280, 96, 'access', ['LAST ACCESS', hex(live.lastAddr || 0), `reads ${live.reads || 0} · writes ${live.writes || 0}`], !!(live.reads || live.writes))}
    ${block(644, 80, 264, 96, 'path', ['PATH', 'CPU access via BATBOARD', 'flat byte array'])}
    ${block(52, 192, 856, 80, 'window', ['LIVE BYTE WINDOW', `start ${hex(window.addr || 0)}`, bytesText(window.bytes)])}
    <text x="52" y="292" class="hw-silk">32 BYTES AT THE LAST ACCESS · NOT CACHE BANKS</text>
    ${cells}
  `, 'RAM is one flat 1 MB array. The cells are the live bytes around the last accessed address.');
}

function romView(live, def) {
  const window = live.window || { addr: 0, bytes: [] };
  const cells = (window.bytes || []).slice(0, 16).map((byte, i) => cell(
    52 + i * 54,
    300,
    50,
    60,
    `rom-${i}`,
    hex(i).slice(-2),
    (byte >>> 0).toString(16).padStart(2, '0')
  )).join('');
  return die('WAYNE BIOS ROM · 64 KB AT 0x00000000', `
    ${block(52, 80, 280, 96, 'map', ['ADDRESS MAP', `base ${hex(live.base || 0)}`, `size ${live.size || def.config?.size || 65536} bytes`])}
    ${block(348, 80, 280, 96, 'protect', ['PROTECTION', 'read-only in every mode', `reads ${live.reads || 0}`], (live.reads || 0) > 0)}
    ${block(644, 80, 264, 96, 'boot', ['BOOT ROLE', 'WAYNE-32 starts at 0', 'BIOS loads the boot sector'])}
    ${block(52, 192, 856, 80, 'header', ['FIRST BIOS BYTES', bytesText(window.bytes), 'these bytes are the installed ROM image'])}
    <text x="52" y="292" class="hw-silk">ROM BYTE 0–15</text>
    ${cells}
    <text x="52" y="500" class="hw-silk">WRITES ARE REJECTED · FIRMWARE IS LOADED AT POWER ON</text>
  `, 'ROM holds WAYNE BIOS. The cells are the live bytes at the start of that installed image.');
}

function memoryControllerView(live, def) {
  return die('MEMORY CONTROLLER · LATENCY AND COMPLETION COUNTS', `
    ${block(52, 80, 280, 110, 'latency', ['LATENCY', `${live.latency ?? def.config?.latency ?? 1} cycle`, `queue ${live.queueDepth || 0}`], (live.queueDepth || 0) > 0)}
    ${block(348, 80, 280, 110, 'done', ['COMPLETED', `${live.completed || 0}`, `errors ${live.errors || 0}`], (live.completed || 0) > 0)}
    ${block(644, 80, 264, 110, 'path', ['INSTALLED PATH', 'records RAM traffic counts', 'CPU still uses BATBOARD'])}
    ${block(52, 214, 856, 120, 'note', ['WHAT THIS CONTROLLER DOES', 'It stores latency, queue depth, completed accesses, and errors.', 'WAYNE-32 loads and stores still travel through BATBOARD to RAM.', 'This drawing does not invent a second memory fabric.'], (live.completed || 0) > 0)}
    <text x="52" y="500" class="hw-silk">CONFIGURED LATENCY ${live.latency ?? def.config?.latency ?? 1}</text>
  `, 'The memory controller records latency and completion counts. CPU accesses continue to go through BATBOARD.');
}

function storageView(live, def) {
  const files = Array.isArray(live.files) ? live.files : [];
  const names = files.slice(0, 8).map((item, i) => cell(
    52 + (i % 8) * 108,
    300,
    100,
    70,
    `file-${i}`,
    item.name || `FILE ${i}`,
    item.type === 2 ? 'DIR' : `${item.size || 0} B`
  )).join('');
  return die('BATVAULT · 8 MB · 512-BYTE SECTORS', `
    ${block(52, 80, 280, 96, 'disk', ['DISK', `${live.capacity || def.config?.capacity || 8388608} bytes`, `${live.sectors || 16384} sectors`], true)}
    ${block(348, 80, 280, 96, 'head', ['CURRENT LBA', `${live.lba || 0}`, `count ${live.count || 1}`], !!live.busy)}
    ${block(644, 80, 264, 96, 'files', ['DIRECTORY', `${files.length || live.files || 0} entries`, live.activity?.[live.activity.length - 1]?.detail || 'idle'])}
    ${block(52, 192, 856, 80, 'fs', ['FILESYSTEM', 'directory starts at sector 64', 'data starts at sector 128'])}
    <text x="52" y="292" class="hw-silk">LIVE DIRECTORY ENTRIES</text>
    ${names || '<text x="52" y="330">no directory entries</text>'}
    <text x="52" y="500" class="hw-silk">FILES SURVIVE SHUTDOWN · THE DISK IMAGE IS THE INSTALLED STORE</text>
  `, 'BATVAULT is the 8 MB disk. The cells are live directory entries, not decorative NAND chips.');
}

function storageControllerView(live, def) {
  const activity = live.activity || [];
  const rows = activity.slice(-4).map((item, i) => `<text x="64" y="${250 + i * 22}">${esc(item.op)} · ${esc(item.detail)}</text>`).join('');
  return die('STORAGE CONTROLLER · LBA AND SECTOR TRANSFER', `
    ${block(52, 80, 280, 110, 'lba', ['LBA', `${live.lba || 0}`, `count ${live.count || 1}`], !!live.busy)}
    ${block(348, 80, 280, 110, 'sector', ['SECTOR', `${def.config?.sector || 512} bytes`, live.busy ? 'busy' : 'idle'], !!live.busy)}
    ${block(644, 80, 264, 110, 'mmio', ['MMIO', hex(def.mmio || 0x00f04000), 'IRQ 3 on completion'])}
    ${block(52, 210, 856, 160, 'activity', ['RECENT TRANSFERS', activity.length ? '' : 'idle'], activity.length > 0)}
    ${rows}
    <text x="52" y="500" class="hw-silk">THIS CONTROLLER MOVES SECTORS · BATVAULT HOLDS THE DISK IMAGE</text>
  `, 'The storage controller selects an LBA and transfers 512-byte sectors to and from BATVAULT.');
}

function boardView(live, inspect) {
  const devices = live.devices || [];
  const chips = devices.slice(0, 12).map((id, i) => cell(
    52 + (i % 6) * 144,
    292 + Math.floor(i / 6) * 70,
    136,
    60,
    id,
    id,
    'attached',
    inspect?.lastTransaction?.dest === id
  )).join('');
  const last = inspect?.lastTransaction || live.last;
  return die('BATBOARD · DECODE, TRANSACT, RECORD', `
    ${block(52, 80, 280, 96, 'decode', ['DECODE', `${devices.length} attached devices`, `history ${live.history || 0}`])}
    ${block(348, 80, 280, 96, 'txn', ['TRANSACTIONS', `${live.transactions || 0}`, `cycle ${live.cycle || 0}`], (live.transactions || 0) > 0)}
    ${block(644, 80, 264, 96, 'last', ['LAST ACCESS', last ? `${last.op} ${last.dest}` : 'idle', last ? hex(last.addr) : '—'], !!last)}
    ${block(52, 192, 856, 80, 'role', ['MOTHERBOARD ROLE', 'every CPU read and write is a BATBOARD transaction', 'address, data, and control are fields of that transaction'])}
    <text x="52" y="284" class="hw-silk">ATTACHED DEVICES</text>
    ${chips}
  `, 'BATBOARD is the installed interconnect. The chips are the devices currently attached to the bus.');
}

function addressBusView(live, inspect) {
  const last = inspect?.lastTransaction;
  return die('ADDRESS BUS · 32-BIT TRANSACTION FIELD', `
    ${block(52, 80, 856, 100, 'addr', ['LAST ADDRESS', hex(live.lastAddr ?? last?.addr ?? 0), `from ${live.lastSource || last?.source || '—'} to ${live.lastDest || last?.dest || '—'}`], live.lastAddr != null || !!last)}
    ${block(52, 200, 416, 140, 'width', ['WIDTH', '32 bits', 'selects ROM, RAM, or MMIO'])}
    ${block(484, 200, 424, 140, 'decode', ['DECODE RESULT', live.lastDest || last?.dest || 'none', 'BATBOARD uses this field to pick a device'])}
    ${trace('address', 'M80 400 H880')}
    <text x="52" y="500" class="hw-silk">THIS IS THE ADDRESS FIELD OF A BATBOARD TRANSACTION · NOT A SEPARATE WIRE MODEL</text>
  `, 'The address bus is the 32-bit address field on each BATBOARD transaction.');
}

function dataBusView(live, inspect) {
  const last = inspect?.lastTransaction;
  return die('DATA BUS · PAYLOAD AND RESULT FIELD', `
    ${block(52, 80, 416, 120, 'payload', ['PAYLOAD', hex(live.lastPayload ?? last?.payload ?? 0), `size ${live.lastSize ?? last?.size ?? 0} bytes`], live.lastPayload != null || !!last)}
    ${block(484, 80, 424, 120, 'result', ['RESULT', hex(live.lastResult ?? last?.result ?? 0), last ? `${last.op} ${last.dest}` : 'idle'])}
    ${block(52, 220, 856, 120, 'role', ['WHAT MOVES HERE', 'write payload or read result of the last transaction', '32-bit words, with byte size recorded on the transaction'])}
    ${trace('data', 'M80 400 H880')}
    <text x="52" y="500" class="hw-silk">THIS IS THE DATA FIELD OF A BATBOARD TRANSACTION · NOT A SEPARATE WIRE MODEL</text>
  `, 'The data bus is the payload and result field on each BATBOARD transaction.');
}

function controlBusView(live, inspect) {
  const last = inspect?.lastTransaction;
  return die('CONTROL BUS · READ OR WRITE', `
    ${block(52, 80, 856, 110, 'op', ['LAST OPERATION', live.lastOp || last?.op || 'idle', `${live.lastSource || last?.source || '—'} → ${live.lastDest || last?.dest || '—'}`], !!(live.lastOp || last))}
    ${block(52, 210, 416, 140, 'ops', ['INSTALLED OPS', 'read', 'write'])}
    ${block(484, 210, 424, 140, 'source', ['SOURCE', live.lastSource || last?.source || 'none', 'CPU, DMA, or another master'])}
    ${trace('control', 'M80 400 H880')}
    <text x="52" y="500" class="hw-silk">THIS IS THE OPERATION FIELD OF A BATBOARD TRANSACTION · NOT A SEPARATE WIRE MODEL</text>
  `, 'The control bus is the read or write field on each BATBOARD transaction.');
}

function busControllerView(live) {
  const routes = live.routes || live.devices || [];
  const chips = routes.slice(0, 12).map((id, i) => cell(
    52 + (i % 6) * 144,
    292 + Math.floor(i / 6) * 70,
    136,
    60,
    id,
    id,
    'route'
  )).join('');
  return die('BUS CONTROLLER · ROUTE EACH TRANSACTION', `
    ${block(52, 80, 856, 96, 'route', ['ROUTING', `${routes.length} decode routes`, `transactions ${live.transactions || 0}`], (live.transactions || 0) > 0)}
    ${block(52, 192, 856, 80, 'job', ['JOB', 'match the address to one attached device', 'record the completed or failed transaction'])}
    <text x="52" y="284" class="hw-silk">DECODE ROUTES</text>
    ${chips}
  `, 'The bus controller is the BATBOARD decode path that routes each transaction to one device.');
}

function clockView(live) {
  return die('CLOCK · INSTRUCTION-STEP COUNTER', `
    ${block(52, 80, 280, 120, 'cycles', ['CYCLES', `${live.cycles || 0}`, live.unit || 'instruction-step'], (live.cycles || 0) > 0)}
    ${block(348, 80, 280, 120, 'retired', ['RETIRED', `${live.retired || 0}`, 'completed instructions'])}
    ${block(644, 80, 264, 120, 'cpu', ['DRIVES', 'WAYNE-32', 'one step per counted cycle group'])}
    ${block(52, 220, 856, 140, 'note', ['WHAT THIS CLOCK IS', 'The installed clock counts WAYNE-32 instruction steps.', 'It is not a separate crystal oscillator model.', 'System control can also read the CPU cycle count.'], (live.cycles || 0) > 0)}
  `, 'The clock is the instruction-step count of WAYNE-32.');
}

function keyboardView(live, def) {
  const buffer = live.buffer || [];
  const cells = Array.from({ length: 16 }, (_, i) => cell(
    52 + (i % 8) * 108,
    292 + Math.floor(i / 8) * 70,
    100,
    60,
    `key-${i}`,
    `SLOT ${i}`,
    buffer[i] != null ? String(buffer[i]) : 'empty',
    buffer[i] != null
  )).join('');
  return die('KEYBOARD CONTROLLER · 64-CODE BUFFER · IRQ 1', `
    ${block(52, 80, 280, 96, 'buffer', ['SCAN BUFFER', `queued ${live.buffered || 0} / ${live.capacity || 64}`, `last ${live.last || 0}`], (live.buffered || 0) > 0)}
    ${block(348, 80, 280, 96, 'mmio', ['MMIO', hex(def.mmio || 0x00f01000), 'offset 0 length · offset 4 pop'])}
    ${block(644, 80, 264, 96, 'irq', ['INTERRUPT', 'vector 1', 'raised on each press'])}
    ${block(52, 192, 856, 80, 'path', ['GOTHAM PATH', 'the kernel polls this buffer in the desktop loop', 'guest programs use KEY or READ syscalls'])}
    <text x="52" y="284" class="hw-silk">FIRST 16 QUEUED CODES</text>
    ${cells}
  `, 'Visitor keys enter only through this controller. The cells are the live scan-code buffer.');
}

function mouseView(live, def) {
  const x = live.x ?? 0;
  const y = live.y ?? 0;
  const px = 80 + (x / 319) * 520;
  const py = 200 + (y / 199) * 260;
  return die('MOUSE CONTROLLER · 320×200 · IRQ 2', `
    ${block(52, 80, 220, 88, 'x', ['X', `${x}`, 'clamped 0–319'], true)}
    ${block(288, 80, 220, 88, 'y', ['Y', `${y}`, 'clamped 0–199'])}
    ${block(524, 80, 180, 88, 'btn', ['BUTTONS', live.buttons ? 'pressed' : 'released', `mask ${live.buttons || 0}`], !!live.buttons)}
    ${block(720, 80, 188, 88, 'mmio', ['MMIO', hex(def.mmio || 0x00f02000), 'IRQ 2'])}
    <rect x="80" y="200" width="520" height="260" rx="4" class="hw-screen"></rect>
    <circle cx="${px}" cy="${py}" r="6" class="hw-pointer"></circle>
    ${block(620, 200, 288, 260, 'path', ['GOTHAM PATH', 'kernel polls x, y, buttons', 'draws one white pointer pixel', 'guest uses MOUSE syscall', `live ${x}, ${y}`], true)}
  `, 'The mouse controller stores the clamped 320×200 pointer. The marker is that live coordinate on the panel.');
}

function timerView(live, def) {
  const period = live.period ?? def.config?.period ?? 100;
  const ticks = live.ticks ?? 0;
  const phase = period ? (ticks % period) / period : 0;
  return die('SYSTEM TIMER · TICKS, PERIOD, IRQ 0', `
    ${block(52, 80, 280, 110, 'ticks', ['TICK COUNTER', `${ticks}`, `period ${period}`], live.enabled !== false)}
    ${block(348, 80, 280, 110, 'enable', ['ENABLE', live.enabled === false ? 'stopped' : 'running', 'armed after boot stage 3'], live.enabled !== false)}
    ${block(644, 80, 264, 110, 'irq', ['IRQ 0', 'raised every period', hex(def.mmio || 0x00f03000)])}
    ${block(52, 210, 856, 80, 'kernel', ['KERNEL HANDLER', 'irq_timer increments RAM 0x00038400', 'BATScript SLEEP waits for the next tick'])}
    <rect x="52" y="320" width="856" height="28" rx="4" class="hw-meter"></rect>
    <rect x="52" y="320" width="${Math.max(4, 856 * phase)}" height="28" rx="4" class="hw-meter-fill"></rect>
    <text x="52" y="380" class="hw-silk">POSITION IN THE CURRENT PERIOD · ${ticks % period} / ${period}</text>
  `, 'The timer counts machine steps and raises IRQ 0 when the tick count reaches the period.');
}

function irqView(live, def) {
  const pending = live.pending || 0;
  const mask = live.mask || 0;
  const cells = IRQ_VECTORS.map((item, i) => cell(
    52 + i * 144,
    292,
    136,
    70,
    `irq-${item[0]}`,
    `IRQ ${item[0]}`,
    item[1],
    (pending & (1 << item[0])) !== 0
  )).join('');
  const queue = (live.queue || []).slice(-4).map((item, i) => `<text x="64" y="${420 + i * 20}">vector ${esc(item.vector)} from ${esc(item.source)}</text>`).join('');
  return die('INTERRUPT CONTROLLER · 6 VECTORS', `
    ${block(52, 80, 280, 96, 'pending', ['PENDING', hex(pending), `mask ${hex(mask)}`], pending !== 0)}
    ${block(348, 80, 280, 96, 'cpu', ['WAYNE-32', 'BIOS stubs at 0x100', `MMIO ${hex(def.mmio || 0x00f07000)}`])}
    ${block(644, 80, 264, 96, 'count', ['VECTORS', `${def.config?.vectors || 6}`, 'timer key mouse disk GPU other'])}
    ${block(52, 192, 856, 80, 'queue', ['RECENT RAISES', `${(live.queue || []).length} recorded in the live queue`], (live.queue || []).length > 0)}
    <text x="52" y="284" class="hw-silk">PENDING BITS</text>
    ${cells}
    ${queue}
  `, 'The interrupt controller collects the six installed vectors and delivers them to WAYNE-32.');
}

function dmaView(live, def) {
  const jobs = live.jobs || [];
  const rows = jobs.slice(-4).map((job, i) => `<text x="64" y="${360 + i * 22}">${hex(job.from || job.src || 0)} → ${hex(job.to || job.dst || 0)} · ${esc(job.bytes || job.len || 0)} bytes</text>`).join('');
  return die('DMA CONTROLLER · BLOCK COPY · 64-BYTE STEPS', `
    ${block(52, 80, 280, 110, 'job', ['CURRENT JOB', `src ${hex(live.src || 0)}`, `dst ${hex(live.dst || 0)}`], !!live.busy)}
    ${block(348, 80, 280, 110, 'len', ['LENGTH', `${live.len || 0} bytes`, `${def.config?.chunk || 64} bytes per step`], !!live.len)}
    ${block(644, 80, 264, 110, 'mmio', ['MMIO', hex(def.mmio || 0x00f08000), live.busy ? 'busy' : 'idle'], !!live.busy)}
    ${block(52, 210, 856, 100, 'boot', ['BOOT USE', 'WAYNE BIOS copies sector 0 from 0x00018000 to 0x00020000', 'DMA writes BATBOARD directly, one chunk at a time'])}
    ${rows || '<text x="52" y="360">no recorded DMA jobs</text>'}
  `, 'DMA copies blocks of bytes without a CPU instruction per byte. BIOS uses it during boot.');
}

function audioView(live, def) {
  return die('AUDIO CONTROLLER · TONE QUEUE', `
    ${block(52, 80, 280, 120, 'tone', ['LAST TONE', `freq ${live.last?.frequency || 0}`, live.last ? `${live.last.waveform || 'square'} · ${live.last.duration || 0} ms` : 'idle'], !!live.last)}
    ${block(348, 80, 280, 120, 'queue', ['QUEUE', `${live.queued || 0} / ${live.capacity || 32}`, 'oldest tone drops when full'], (live.queued || 0) > 0)}
    ${block(644, 80, 264, 120, 'mmio', ['MMIO', hex(def.mmio || 0x00f05000), 'syscall 12 AUDIO'])}
    ${block(52, 220, 856, 140, 'host', ['HOST PLAYBACK', 'the browser plays a tone only after a visitor gesture', 'this device stores the request; it is not a separate sound card model', `volume ${live.last?.volume ?? '—'}`], !!live.last)}
  `, 'Guest programs request tones through GOTHAM OS. The controller queues those tone requests.');
}

function networkView(live, def) {
  return die('NETWORK ADAPTER · ISOLATED LOOPBACK', `
    ${block(52, 80, 280, 120, 'mac', ['MAC', hex(live.mac || 0x42415401), 'installed adapter address'])}
    ${block(348, 80, 280, 120, 'tx', ['TX QUEUE', `${live.tx ?? 0}`, 'internal frames only'], (live.tx || 0) > 0)}
    ${block(644, 80, 264, 120, 'rx', ['RX QUEUE', `${live.rx ?? 0}`, 'looped back locally'], (live.rx || 0) > 0)}
    ${block(52, 220, 856, 140, 'isolate', ['ISOLATION', 'no public internet path', `MMIO ${hex(def.mmio || 0x00f06000)}`, 'IRQ 5'], true)}
  `, 'The adapter stays on an isolated internal network. Frames loop back inside the machine.');
}

function powerView(live) {
  return die('POWER CONTROLLER · SIMULATED RAILS', `
    ${block(52, 80, 280, 120, 'watts', ['SIMULATED POWER', `${live.power ?? 0} W`, live.throttled ? 'throttled' : 'in range'], (live.power || 0) > 0)}
    ${block(348, 80, 280, 120, 'cpu', ['CPU LOAD', 'derived from machine activity', 'feeds the watt model'])}
    ${block(644, 80, 264, 120, 'gpu', ['GPU LOAD', 'derived from presented frames', hex(0x00f09000)])}
    ${trace('power', 'M80 280 H880')}
    ${block(52, 310, 856, 120, 'rails', ['RAILS', 'CPU · GPU · RAM follow this simulated model', 'MMIO reports temperature, throttle, and watts'], true)}
  `, 'Power values are the PowerThermal model. They are simulated watts, not a measured supply.');
}

function coolingView(live) {
  return die('COOLING SYSTEM · COOLER SETTING AND THRESHOLD', `
    ${block(52, 80, 280, 120, 'cooler', ['COOLER', `${live.cooler ?? 0}`, 'writable at power MMIO offset 12'], (live.cooler || 0) > 0)}
    ${block(348, 80, 280, 120, 'limit', ['THRESHOLD', '90 °C simulated', live.throttled ? 'THROTTLED' : 'below limit'], !!live.throttled)}
    ${block(644, 80, 264, 120, 'temp', ['TEMPERATURE', `${live.temperature ?? 0} °C`, 'same PowerThermal sensor'])}
    ${block(52, 220, 856, 140, 'note', ['WHAT COOLING IS', 'Cooling is the cooler setting on the power and thermal model.', 'There is no separate physical cooler device.', 'The fan view follows this same cooler value.'], true)}
  `, 'Cooling is the cooler setting and 90 °C threshold on the simulated PowerThermal model.');
}

function fanView(live) {
  const cooler = live.cooler ?? 0;
  return die('FAN CONTROLLER · FOLLOWS THE COOLER SETTING', `
    ${block(52, 80, 856, 100, 'source', ['SOURCE', live.source || 'PowerThermal.cooler', `cooler ${cooler}`], cooler > 0)}
    <circle cx="240" cy="340" r="90" class="hw-fan"></circle>
    <path class="hw-fan-blade" d="M240 340 L240 270 A70 70 0 0 1 300 370 Z"></path>
    <path class="hw-fan-blade" d="M240 340 L310 340 A70 70 0 0 1 200 400 Z"></path>
    <path class="hw-fan-blade" d="M240 340 L170 340 A70 70 0 0 1 280 270 Z"></path>
    ${block(400, 250, 460, 180, 'note', ['NO SEPARATE FAN DEVICE', 'This drawing follows the cooler setting.', `speed follows ${cooler}`, 'simulated only'], cooler > 0)}
  `, 'The fan controller has no independent hardware. It follows PowerThermal.cooler.');
}

function thermalView(live) {
  const temp = live.temperature ?? 0;
  const width = Math.max(8, Math.min(856, (temp / 100) * 856));
  return die('THERMAL MONITORING · SIMULATED SENSOR', `
    ${block(52, 80, 280, 110, 'temp', ['TEMPERATURE', `${temp} °C`, 'simulated'], temp > 0)}
    ${block(348, 80, 280, 110, 'limit', ['THRESHOLD', '90 °C', live.throttled ? 'throttled' : 'normal'], !!live.throttled)}
    ${block(644, 80, 264, 110, 'cool', ['COOLER', `${live.cooler ?? 0}`, 'affects the same model'])}
    <rect x="52" y="230" width="856" height="36" rx="4" class="hw-meter"></rect>
    <rect x="52" y="230" width="${width}" height="36" rx="4" class="hw-meter-fill"></rect>
    ${block(52, 290, 856, 120, 'note', ['SENSOR PATH', 'Temperature comes from PowerThermal.', 'The meter is that live reading against a 100 °C scale.', 'This is not a second thermometer device.'], true)}
  `, 'Thermal monitoring reads the simulated PowerThermal temperature.');
}

function systemView(live, def) {
  const stages = ['0 RESET', '1 BIOS', '2 BOOT', '3 KERNEL', '4 DESKTOP'];
  const cells = stages.map((label, i) => cell(
    52 + i * 172,
    292,
    160,
    70,
    `stage-${i}`,
    label,
    (live.stage ?? 0) === i ? 'current' : '—',
    (live.stage ?? 0) === i
  )).join('');
  return die('SYSTEM CONTROL · BOOT STAGE AND INTERRUPT ENABLE', `
    ${block(52, 80, 280, 96, 'stage', ['BOOT STAGE', `${live.stage ?? 0}`, 'firmware writes offset 0'], (live.stage || 0) > 0)}
    ${block(348, 80, 280, 96, 'irq', ['INTERRUPT ENABLE', 'offset 4', 'kernel writes 1 at stage 3'])}
    ${block(644, 80, 264, 96, 'cycles', ['CYCLE READ', `${live.cycles || 0}`, hex(def.mmio || 0x00f0a000)])}
    ${block(52, 192, 856, 80, 'role', ['WHO WRITES THIS', 'BIOS writes 1, bootloader writes 2, kernel writes 3 then 4', 'the host waits for stage 4 and the first PRESENT'])}
    <text x="52" y="284" class="hw-silk">INSTALLED BOOT STAGES</text>
    ${cells}
  `, 'System control records the boot stage, enables interrupts, and exposes the CPU cycle count.');
}

function deviceView(live, def, inspect, id) {
  const entries = Object.entries(live).filter(([key]) => !['config', 'inputs', 'outputs', 'preview', 'window'].includes(key)).slice(0, 8);
  const rows = entries.map((entry, i) => `<text x="64" y="${120 + i * 28}">${esc(entry[0])}: ${esc(formatValue(entry[1]))}</text>`).join('');
  return die((def.name || id).toUpperCase(), `
    ${block(52, 80, 856, 360, 'device', [def.name || id], live.status === 'Active')}
    ${rows}
  `, `${def.name || id} is drawn from its live inspect data.`);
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

/** GOTHAM OS services requested by the kernel through RAM mailboxes. */

import { compile } from './batscript.js';
import { DISK_SIZE, RAM_SIZE } from './constants.js';
import { VERSION_LABEL } from '../js/version.js';
import {
  APPS, APP, BUF_STRIDE, CALC_A, CALC_B, CALC_DONE, CALC_OP, CALC_RES, CLOCK, CLICK_PENDING, CLOSE_REQ,
  CMD_BUF, CONSOLE, CPU_ACT, CTX, DSK_ACT, FS_OP, FS_PATH, FS_RESULT, FS_STATUS, GPU_ACT,
  HEAP_BASE, KEY, KEY_PENDING, LAB_NAME, LAB_REQ, MEM_ACT, MENU, MODS, NOTIFY, OPEN_MASK,
  OPEN_REQ, SHELL_FLAG, SHELL_LEN, TITLE, TMP_ACT, WHEEL, WIN, bufAddr, winAddr
} from './osmap.js';

const CFG = 'GOTHAM.CFG';
const COMMANDS = [
  'HELP', 'INFO', 'LS', 'PWD', 'CD', 'CAT', 'MKDIR', 'WRITE', 'DELETE', 'RENAME',
  'COPY', 'MOVE', 'TOUCH', 'RUN', 'CLEAR', 'PS', 'KILL', 'MEM', 'CPU', 'DISK',
  'GPU', 'VERSION', 'REBOOT', 'SHUTDOWN'
];

function readStr(machine, addr, max = 64) {
  let text = '';
  for (let i = 0; i < max; i += 1) {
    const ch = machine.ram.read(addr + i, 1);
    if (!ch) break;
    text += String.fromCharCode(ch);
  }
  return text;
}

function wrapText(text, width = 36) {
  return String(text).split('\n').map((line) => {
    if (line.length <= width) return line;
    const words = line.split(' ');
    const rows = [];
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > width && current) {
        rows.push(current);
        current = word;
      } else current = next;
    }
    if (current) rows.push(current);
    return rows.join('\n');
  }).join('\n');
}

function writeStr(machine, addr, text, max = 240) {
  const value = String(text).slice(0, max - 1);
  for (let i = 0; i < value.length; i += 1) machine.ram.write(addr + i, value.charCodeAt(i), 1);
  machine.ram.write(addr + value.length, 0, 1);
}

function writeBuf(machine, app, text) {
  writeStr(machine, bufAddr(app), wrapText(text, app === 2 ? 18 : 36), BUF_STRIDE);
}

export function createOsState() {
  return {
    cwd: '',
    handles: {},
    nextHandle: 3,
    heap: HEAP_BASE,
    calc: { expr: '0', history: [], details: false, lastPath: '', job: null },
    editor: { path: 'NOTE', text: '', loaded: false, dirty: false, undo: [], redo: [], find: '', wrap: true, confirm: false },
    settingsIndex: 0,
    refreshCycle: 0,
    filesIndex: 0,
    filesView: '',
    filesHist: [''],
    filesHistAt: 0,
    filesSearch: '',
    filesSort: 'name',
    filesClip: null,
    processes: [{ pid: 0, name: 'GOTHAM', state: 'running', mode: 'supervisor', start: 0, cycles: 0, memory: 0x30000, pc: 0, exit: null }],
    nextPid: 1,
    shellOut: 'GOTHAM SHELL\nTRY HELP\nWRITE NOTE HELLO\nLS',
    guestOut: '',
    shellHist: [],
    shellHistAt: -1,
    shellLine: '',
    settings: { theme: 'graphite', wallpaper: 'grid', volume: 4, welcome: 0, keys: 'default' },
    notify: '',
    notifyUntil: 0,
    welcomeStep: 0,
    labs: { source: 'print 7 + 8\n', status: 'READY', listing: '' },
    hardIndex: 0,
    helpTopic: 'desktop',
    focusApp: 0,
    booted: false,
    lastRetired: 0,
    lastCycles: 0,
    lastClick: { x: 0, y: 0, t: 0 },
    labRequest: ''
  };
}

function resolvePath(os, name) {
  if (!name) return os.cwd;
  if (name.startsWith('/')) return name.slice(1);
  return os.cwd ? `${os.cwd}/${name}` : name;
}

function listDir(machine, os, path = os.cwd) {
  const parent = path ? ((machine.storage.fs.find(path)?.index ?? -1) + 1) : 0;
  let items = machine.storage.fs.entries().filter((item) => item.parent === parent);
  if (os.filesSearch) items = items.filter((item) => item.name.toLowerCase().includes(os.filesSearch.toLowerCase()));
  items.sort((a, b) => {
    if (os.filesSort === 'size') return (a.size || 0) - (b.size || 0);
    if (os.filesSort === 'type') return a.type - b.type || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
  return items;
}

function looksLikeSource(bytes) {
  if (!bytes.length) return false;
  for (const byte of bytes) {
    if (byte === 9 || byte === 10 || byte === 13) continue;
    if (byte < 32 || byte > 126) return false;
  }
  const text = new TextDecoder().decode(bytes);
  return /\b(print|let|fn|while|if)\b/.test(text);
}

function isText(bytes) {
  return [...bytes].every((byte) => byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126));
}

function clockText(machine) {
  const started = machine.poweredAt || Date.now();
  const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`.slice(0, 7);
}

function notify(machine, os, text) {
  os.notify = text;
  os.notifyUntil = Date.now() + 2500;
  writeStr(machine, NOTIFY, text, 40);
}

function win(machine, app) {
  const at = winAddr(app);
  return {
    flags: machine.ram.read(at),
    x: machine.ram.read(at + 4),
    y: machine.ram.read(at + 8),
    w: machine.ram.read(at + 12),
    h: machine.ram.read(at + 16),
    z: machine.ram.read(at + 20)
  };
}

function requestOpen(machine, app) {
  machine.ram.write(OPEN_REQ, app);
}

function requestClose(machine, app) {
  machine.ram.write(CLOSE_REQ, app);
}

function loadSettings(machine, os) {
  try {
    const text = new TextDecoder().decode(machine.storage.fs.readFile(CFG));
    for (const line of text.split('\n')) {
      const [key, value] = line.split('=');
      if (!key) continue;
      if (key === 'volume' || key === 'welcome') os.settings[key] = Number(value) || 0;
      else if (key in os.settings) os.settings[key] = value;
    }
  } catch {
    os.settings.welcome = 0;
  }
}

function saveSettings(machine, os) {
  const text = Object.entries(os.settings).map(([key, value]) => `${key}=${value}`).join('\n');
  machine.storage.fs.create(CFG, 1, new TextEncoder().encode(text));
}

function parseArgs(raw) {
  const args = [];
  let current = '';
  let quote = false;
  for (const ch of raw) {
    if (ch === '"') { quote = !quote; continue; }
    if (!quote && /\s/.test(ch)) {
      if (current) args.push(current);
      current = '';
    } else current += ch;
  }
  if (current) args.push(current);
  return args;
}

function tokenizeExpr(expr) {
  const tokens = [];
  const src = String(expr).replace(/\s+/g, '');
  for (let i = 0; i < src.length; ) {
    const ch = src[i];
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let value = '';
      while (i < src.length && /[0-9.]/.test(src[i])) value += src[i++];
      if ((value.match(/\./g) || []).length > 1) throw new Error('bad number');
      tokens.push(value);
      continue;
    }
    throw new Error(`bad token ${ch}`);
  }
  return tokens;
}

function requestCalc(machine, op, left, right) {
  machine.ram.write(CALC_A, Math.round(left * 1000) | 0);
  machine.ram.write(CALC_B, Math.round(right * 1000) | 0);
  machine.ram.write(CALC_OP, op);
  machine.ram.write(CALC_DONE, 0);
}

function compileOps(expr) {
  const tokens = tokenizeExpr(expr);
  const output = [];
  const ops = [];
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, 'u-': 3 };
  const apply = () => {
    const op = ops.pop();
    const right = output.pop();
    const left = op === 'u-' ? 0 : output.pop();
    if (left == null || right == null) throw new Error('bad expression');
    output.push({ op: op === '+' ? 1 : op === '-' || op === 'u-' ? 2 : op === '*' ? 3 : 4, left, right });
  };
  let prev = null;
  for (const token of tokens) {
    if (!Number.isNaN(Number(token)) && token !== '') {
      output.push(Number(token));
    } else if (token === '(') ops.push(token);
    else if (token === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') apply();
      if (ops.pop() !== '(') throw new Error('bad parentheses');
    } else if ('+-*/'.includes(token)) {
      const op = token === '-' && (prev == null || '+-*/('.includes(prev)) ? 'u-' : token;
      while (ops.length && ops[ops.length - 1] !== '(' && (prec[ops[ops.length - 1]] || 0) >= prec[op]) apply();
      ops.push(op);
    } else throw new Error('bad token');
    prev = token;
  }
  while (ops.length) {
    if (ops[ops.length - 1] === '(') throw new Error('bad parentheses');
    apply();
  }
  if (output.length !== 1) throw new Error('bad expression');
  return output[0];
}

function startCalc(machine, os) {
  try {
    os.calc.job = { tree: compileOps(os.calc.expr), stack: [], expr: os.calc.expr };
    os.calc.expr = '...';
  } catch (err) {
    os.calc.expr = String(err.message || err).slice(0, 16);
  }
}

function pumpCalc(machine, os) {
  const job = os.calc.job;
  if (!job) return;
  if (machine.ram.read(CALC_OP)) return;
  if (machine.ram.read(CALC_DONE) === 2) {
    os.calc.job = null;
    os.calc.expr = 'divide by zero';
    machine.ram.write(CALC_DONE, 0);
    return;
  }
  if (machine.ram.read(CALC_DONE) === 1) {
    job.stack.push((machine.ram.read(CALC_RES) | 0) / 1000);
    machine.ram.write(CALC_DONE, 0);
  }
  const walk = (node) => {
    if (typeof node === 'number') {
      job.stack.push(node);
      return true;
    }
    if (!node.leftDone) {
      if (!walk(node.left)) return false;
      node.leftDone = true;
    }
    if (!node.rightDone) {
      if (!walk(node.right)) return false;
      node.rightDone = true;
    }
    if (!node.asked) {
      const right = job.stack.pop();
      const left = job.stack.pop();
      requestCalc(machine, node.op, left, right);
      node.asked = true;
      return false;
    }
    return true;
  };
  if (typeof job.tree === 'number') {
    finishCalc(os, job.expr, job.tree);
    return;
  }
  if (walk(job.tree) && !machine.ram.read(CALC_OP) && job.stack.length === 1) {
    finishCalc(os, job.expr, job.stack[0]);
  }
}

function finishCalc(os, expr, value) {
  const shown = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  os.calc.history.unshift(`${expr}=${shown}`);
  os.calc.history = os.calc.history.slice(0, 4);
  os.calc.lastPath = 'WAYNE-32 ADD SUB MUL DIV, milles';
  os.calc.expr = shown;
  os.calc.job = null;
}

function applyCalcKey(machine, os, key) {
  if (key === 84 || key === 116) {
    os.calc.details = !os.calc.details;
    return;
  }
  if (key === 8) {
    os.calc.expr = os.calc.expr.length > 1 ? os.calc.expr.slice(0, -1) : '0';
    return;
  }
  if (key === 67 || key === 99) {
    os.calc.expr = '0';
    return;
  }
  if (key === 13 || key === 61) {
    startCalc(machine, os);
    return;
  }
  const ch = String.fromCharCode(key);
  if ('0123456789+-*/().'.includes(ch)) {
    os.calc.expr = os.calc.expr === '0' && /[0-9.]/.test(ch) ? ch : `${os.calc.expr}${ch}`.slice(0, 18);
  }
}

function openFileItem(machine, os, item) {
  if (!item) return;
  if (item.type === 2) {
    os.cwd = resolvePath(os, item.name);
    os.filesHist = os.filesHist.slice(0, os.filesHistAt + 1);
    os.filesHist.push(os.cwd);
    os.filesHistAt = os.filesHist.length - 1;
    os.filesIndex = 0;
    os.filesView = '';
    return;
  }
  const path = resolvePath(os, item.name);
  const bytes = machine.storage.fs.readFile(path);
  if (looksLikeSource(bytes) || isText(bytes)) {
    loadEditorFile(machine, os, path);
    os.editor.text = new TextDecoder().decode(bytes);
    requestOpen(machine, 4);
    notify(machine, os, `OPEN ${item.name}`);
    return;
  }
  os.filesView = `${item.name} ${bytes.length} bytes`;
}

function diskStats(machine) {
  const used = machine.storage.fs.usedBytes();
  return { used, free: Math.max(0, DISK_SIZE - used), capacity: DISK_SIZE };
}

function refreshApps(machine, os) {
  const files = listDir(machine, os);
  const disk = diskStats(machine);
  const retired = machine.cpu.retired || 0;
  const kernel = os.processes.find((item) => item.pid === 0);
  if (kernel) {
    kernel.pc = machine.cpu.pc || 0;
    kernel.cycles = machine.cpu.cycles || 0;
    kernel.mode = machine.cpu.mode || kernel.mode;
    kernel.state = machine.powered ? 'running' : 'stopped';
  }
  const cycles = machine.cpu.cycles || 0;
  const dRet = Math.max(0, retired - os.lastRetired);
  const dCyc = Math.max(1, cycles - os.lastCycles);
  os.lastRetired = retired;
  os.lastCycles = cycles;
  const cpuPct = Math.min(99, Math.round((dRet / dCyc) * 100));
  machine.ram.write(CPU_ACT, Math.max(1, Math.round(cpuPct / 12)));
  machine.ram.write(MEM_ACT, Math.max(1, Math.round(((os.heap - HEAP_BASE) / RAM_SIZE) * 8) + 1));
  machine.ram.write(GPU_ACT, machine.gpu.frame ? Math.min(8, 2 + (machine.gpu.frame % 6)) : 1);
  machine.ram.write(DSK_ACT, machine.storage.activity.length ? 6 : 1);
  machine.ram.write(TMP_ACT, Math.max(1, Math.min(8, Math.round((machine.power.temperature || 32) / 12))));

  const prompt = `${os.cwd || '/'} > ${os.shellLine}`;
  writeBuf(machine, 1, `${prompt}\n${os.shellOut}`);
  const calcLines = [os.calc.expr, os.calc.history[0] || '', os.calc.details ? os.calc.lastPath || 'T details' : 'T details'];
  writeBuf(machine, 2, calcLines.join('\n'));
  if (os.filesView) writeBuf(machine, 3, os.filesView);
  else {
    const header = `/${os.cwd}  ${os.filesSort}`;
    const rows = files.map((item, i) => `${i === os.filesIndex ? '>' : ' '}${item.type === 2 ? '[' : ' '}${item.name}${item.type === 2 ? ']' : ''} ${item.size || 0}`);
    writeBuf(machine, 3, [header, ...rows, `USED ${disk.used} FREE ${disk.free}`].join('\n') || `${header}\n(empty)`);
  }
  const mark = os.editor.dirty ? '*' : ' ';
  const lines = os.editor.text.split('\n');
  const numbered = os.editor.text ? lines.slice(0, 10).map((line, i) => `${String(i + 1).padStart(2, ' ')} ${line}`) : ['(empty)'];
  writeBuf(machine, 4, `${mark}${os.editor.path}\n${numbered.join('\n')}\n${os.editor.confirm ? 'SAVE? Y/N' : 'CTRL+S SAVE'}`);
  writeBuf(machine, 5, os.processes.map((item) => `${item.pid} ${item.name} ${item.state} ${item.mode || ''} PC ${(item.pc || 0).toString(16)}`).join('\n'));
  writeBuf(machine, 6, [
    `CPU ${cpuPct}% RET ${retired}`,
    `CYC ${cycles} ${machine.cpu.mode}`,
    `RAM ${RAM_SIZE} HEAP ${os.heap - HEAP_BASE}`,
    `GPU F${machine.gpu.frame} VRAM ${machine.gpu.vram.length}`,
    `DISK ${disk.used}/${disk.capacity}`,
    `UP ${clockText(machine)} ST ${machine.system.stage}`,
    `TMP ${Math.round(machine.power.temperature || 0)}C PWR SIM`,
    'HOST UI IS SEPARATE'
  ].join('\n'));
  const settingRows = [
    `THEME ${os.settings.theme}`,
    `PAPER ${os.settings.wallpaper}`,
    `VOL ${os.settings.volume}`,
    `KEYS ${os.settings.keys}`
  ];
  writeBuf(machine, 7, [
    ...settingRows.map((line, i) => `${i === os.settingsIndex ? '>' : ' '}${line}`),
    'DISPLAY 320x200',
    'NET UNAVAILABLE',
    'ARROWS SELECT',
    'ENTER CHANGE  S SAVE'
  ].join('\n'));
  const parts = ['cpu', 'gpu', 'ram', 'rom', 'batvault', 'batboard', 'dma', 'irq', 'monitor', 'keyboard', 'mouse', 'audio', 'network', 'power', 'cooling'];
  const selected = parts[os.hardIndex] || 'cpu';
  const live = machine.inspectComponent(selected).live || {};
  writeBuf(machine, 8, [
    `>${selected.toUpperCase()}`,
    parts.map((id, i) => `${i === os.hardIndex ? '>' : ' '}${id}`).slice(Math.max(0, os.hardIndex - 2), os.hardIndex + 5).join('\n'),
    `ST ${live.status || (machine.powered ? 'Idle' : 'Offline')}`,
    live.frame != null ? `FRAME ${live.frame}` : `SIZE ${live.size || live.capacity || live.vram || ''}`,
    'ENTER OPEN LAB'
  ].join('\n'));
  writeBuf(machine, 9, `${os.labs.status}\n${os.labs.source.slice(0, 180)}\nC COMPILE R RUN S SAVE`);
  const help = {
    desktop: 'CLICK ICONS\nSTART MENU\nALT+TAB SWITCH\nALT+F4 CLOSE',
    1: 'TYPE COMMAND\nENTER RUN\nUP HISTORY',
    2: 'TYPE EXPR\nENTER =\nT DETAILS',
    3: 'ENTER OPEN\nN NEW FOLDER\nD NEW DOCUMENT\nDEL DELETE',
    4: 'TYPE TEXT\nCTRL+S SAVE\nCTRL+Z UNDO',
    5: 'K KILL GUEST\nINFO FROM CPU',
    6: 'LIVE MACHINE\nNOT HOST FPS',
    7: 'ENTER CYCLE\nS SAVE CFG',
    8: 'ARROWS SELECT\nENTER LAB',
    9: 'C COMPILE\nR RUN GUEST\nS SAVE FILE',
    10: 'GUIDE AT\n/guide/\nHISTORY\n/history/'
  };
  writeBuf(machine, 10, help[os.helpTopic] || help.desktop);
  const welcome = [
    'WELCOME TO GOTHAM OS',
    'WAYNE ENTERPRISES',
    os.welcomeStep === 0 ? 'DESKTOP ICONS OPEN APPS' : os.welcomeStep === 1 ? 'START LISTS EVERY APP' : os.welcomeStep === 2 ? 'TERMINAL HELP LISTS CMDS' : os.welcomeStep === 3 ? 'HARDWARE SHOWS PARTS' : 'LABS RUNS BATSCRIPT',
    'ENTER NEXT  ESC SKIP',
    'GUIDE /guide/'
  ];
  writeBuf(machine, 11, welcome.join('\n'));
  writeBuf(machine, 12, 'POWER DOWN?\nYES  NO');

  const focus = machine.ram.read(APP);
  writeStr(machine, TITLE, APPS[focus]?.title || 'GOTHAM', 24);
  if (os.notify && Date.now() > os.notifyUntil) {
    os.notify = '';
    writeStr(machine, NOTIFY, '', 40);
  }
}

export function serviceOs(machine) {
  if (!machine.os) machine.os = createOsState();
  const os = machine.os;
  const ram = machine.ram;
  writeStr(machine, CLOCK, clockText(machine), 8);
  if (machine.system.stage >= 4 && !os.booted) {
    os.booted = true;
    loadSettings(machine, os);
    if (!os.settings.welcome) requestOpen(machine, 11);
    notify(machine, os, 'SYSTEM READY');
  }
  if (ram.read(0x00038108)) {
    os.guestOut = readStr(machine, CONSOLE, 240);
    ram.write(0x00038108, 0);
  }
  let uiDirty = false;
  if (ram.read(SHELL_FLAG)) {
    ram.write(SHELL_FLAG, 0);
    try {
      runShell(machine, os, readStr(machine, CMD_BUF, 80).trim() || os.shellLine);
    } catch (err) {
      os.shellOut = String(err.message || err);
    }
    os.shellLine = '';
    os.guestOut = '';
    ram.write(SHELL_LEN, 0);
    writeStr(machine, CMD_BUF, '', 80);
    writeStr(machine, CONSOLE, os.shellOut, 240);
    uiDirty = true;
  }
  const op = ram.read(FS_OP);
  if (op) {
    ram.write(FS_OP, 0);
    try {
      const result = handleFs(machine, os, op);
      ram.write(FS_RESULT, result >>> 0);
      ram.write(FS_STATUS, 0);
    } catch (err) {
      ram.write(FS_STATUS, 1);
      ram.write(FS_RESULT, 0);
      os.shellOut = String(err.message || err);
    }
    uiDirty = true;
  }
  os.focusApp = ram.read(APP);
  if (os.focusApp === 4 && !os.editor.loaded) {
    loadEditorFile(machine, os, os.editor.path || 'NOTE');
    uiDirty = true;
  }
  if (ram.read(CLICK_PENDING)) {
    ram.write(CLICK_PENDING, 0);
    handleAppClick(machine, os, os.focusApp, ram.read(0x00038240), ram.read(0x00038244));
    uiDirty = true;
  }
  if (ram.read(KEY_PENDING)) {
    const key = ram.read(KEY);
    const mods = ram.read(MODS);
    ram.write(KEY_PENDING, 0);
    ram.write(KEY, 0);
    handleGlobalKey(machine, os, key, mods);
    uiDirty = true;
  }
  const wheel = ram.read(WHEEL);
  if (wheel) {
    ram.write(WHEEL, 0);
    if (os.focusApp === 3) os.filesIndex = Math.max(0, os.filesIndex + (wheel > 0 ? 1 : -1));
    if (os.focusApp === 8) os.hardIndex = Math.max(0, Math.min(14, os.hardIndex + (wheel > 0 ? 1 : -1)));
    uiDirty = true;
  }
  if (ram.read(LAB_REQ)) {
    os.labRequest = readStr(machine, LAB_NAME, 24);
    ram.write(LAB_REQ, 0);
    uiDirty = true;
  }
  pumpCalc(machine, os);
  const cycles = machine.cpu.cycles || 0;
  if (uiDirty || cycles - (os.refreshCycle || 0) >= 1200 || ram.read(APP) !== os.drawnApp) {
    os.refreshCycle = cycles;
    os.drawnApp = ram.read(APP);
    refreshApps(machine, os);
  }
}

function loadEditorFile(machine, os, path) {
  os.editor.path = path || 'NOTE';
  os.editor.undo = [];
  os.editor.redo = [];
  os.editor.dirty = false;
  os.editor.confirm = false;
  os.editor.loaded = true;
  try {
    const bytes = machine.storage.fs.readFile(os.editor.path);
    os.editor.text = new TextDecoder().decode(bytes);
  } catch {
    os.editor.text = '';
  }
}

function handleGlobalKey(machine, os, key, mods) {
  const app = machine.ram.read(APP);
  if (key === 27) {
    machine.ram.write(MENU, 0);
    machine.ram.write(CTX, 0);
    if (app === 11) {
      os.settings.welcome = 1;
      saveSettings(machine, os);
      requestClose(machine, 11);
    }
    return;
  }
  if ((mods & 2) && (key === 27 || key === 91)) {
    machine.ram.write(MENU, machine.ram.read(MENU) ? 0 : 1);
    return;
  }
  if (key === 91) {
    machine.ram.write(MENU, machine.ram.read(MENU) ? 0 : 1);
    return;
  }
  if ((mods & 4) && key === 9) {
    cycleFocus(machine);
    return;
  }
  if ((mods & 4) && (key === 115 || key === 81 || key === 113)) {
    if (app) requestClose(machine, app);
    return;
  }
  if (machine.ram.read(MENU) && (key === 13 || key === 40 || key === 38)) {
    return;
  }
  if (!app) return;
  handleAppKey(machine, os, app, key, mods);
}

function cycleFocus(machine) {
  const open = [];
  for (let app = 1; app <= 12; app += 1) {
    if (machine.ram.read(winAddr(app)) & 1) open.push(app);
  }
  if (!open.length) return;
  const current = machine.ram.read(APP);
  const next = open[(open.indexOf(current) + 1) % open.length];
  requestOpen(machine, next);
}

function handleAppClick(machine, os, app, x, y) {
  const box = win(machine, app);
  const lx = x - box.x;
  const ly = y - box.y;
  if (app === 2) {
    const col = Math.floor((lx - 8) / 36);
    const row = Math.floor((ly - 40) / 18);
    if (col < 0 || col > 3 || row < 0 || row > 3) return;
    const keys = [55, 56, 57, 47, 52, 53, 54, 42, 49, 50, 51, 45, 67, 48, 61, 43];
    applyCalcKey(machine, os, keys[row * 4 + col]);
    return;
  }
  if (app === 3) {
    if (ly >= box.h - 16 && lx < 40) {
      goUp(os);
      return;
    }
    if (os.filesView) {
      os.filesView = '';
      return;
    }
    const files = listDir(machine, os);
    const row = Math.floor((ly - 22) / 8);
    if (row >= 0 && row < files.length) {
      const now = machine.cpu.cycles;
      const dbl = os.filesIndex === row && now - os.lastClick.t < 80000;
      os.filesIndex = row;
      os.lastClick = { x, y, t: now };
      if (dbl) openFileItem(machine, os, files[row]);
    }
    return;
  }
  if (app === 4 && ly >= box.h - 16 && lx < 48) {
    saveEditor(machine, os);
    return;
  }
  if (app === 7) {
    os.settingsIndex = Math.max(0, Math.min(3, Math.floor((ly - 16) / 8)));
    cycleSetting(os, os.settingsIndex);
    return;
  }
  if (app === 8) {
    os.hardIndex = Math.max(0, Math.min(14, Math.floor((ly - 24) / 8) + Math.max(0, os.hardIndex - 2)));
    return;
  }
  if (app === 9) {
    if (lx < 70) compileLabs(machine, os);
    else if (lx < 130) runLabs(machine, os);
    else saveLabs(machine, os);
    return;
  }
  if (app === 11) {
    os.welcomeStep += 1;
    if (os.welcomeStep > 4) {
      os.settings.welcome = 1;
      saveSettings(machine, os);
      requestClose(machine, 11);
    }
    return;
  }
  if (app === 12) {
    if (lx < 80) machine.resetDevices();
    else requestClose(machine, 12);
  }
}

function goUp(os) {
  if (os.filesView) os.filesView = '';
  else if (os.cwd) {
    const parts = os.cwd.split('/');
    parts.pop();
    os.cwd = parts.join('/');
    os.filesIndex = 0;
  }
}

function cycleSetting(os, row) {
  if (row === 0) os.settings.theme = os.settings.theme === 'graphite' ? 'amber' : 'graphite';
  if (row === 1) os.settings.wallpaper = os.settings.wallpaper === 'grid' ? 'plain' : 'grid';
  if (row === 2) os.settings.volume = (os.settings.volume + 1) % 9;
  if (row === 3) os.settings.keys = os.settings.keys === 'default' ? 'compact' : 'default';
}

function saveEditor(machine, os) {
  machine.storage.fs.create(os.editor.path, 1, new TextEncoder().encode(os.editor.text));
  os.editor.dirty = false;
  os.editor.confirm = false;
  notify(machine, os, `SAVED ${os.editor.path}`);
}

function compileLabs(machine, os) {
  try {
    const compiled = compile(os.labs.source);
    os.labs.listing = compiled.listing || '';
    os.labs.status = `COMPILED ${compiled.bytes.length}B`;
    notify(machine, os, 'BATSCRIPT COMPILED');
  } catch (err) {
    os.labs.status = String(err.message || err).slice(0, 28);
    notify(machine, os, 'COMPILE ERROR');
  }
}

function runLabs(machine, os) {
  try {
    const compiled = compile(os.labs.source);
    startGuest(machine, os, 'LABS', compiled.bytes);
    os.labs.status = 'RUNNING';
    notify(machine, os, 'BATSCRIPT RUNNING');
  } catch (err) {
    os.labs.status = String(err.message || err).slice(0, 28);
  }
}

function saveLabs(machine, os) {
  machine.storage.fs.create('PROGRAM.BAT', 1, new TextEncoder().encode(os.labs.source));
  notify(machine, os, 'SAVED PROGRAM.BAT');
}

function handleFs(machine, os, op) {
  const path = resolvePath(os, readStr(machine, FS_PATH, 48));
  if (op === 2) return machine.keyboard.buffer[0] || 0;
  if (op === 3) {
    const data = machine.storage.fs.readFile(path);
    const handle = os.nextHandle++;
    os.handles[handle] = { path, data: Array.from(data), offset: 0 };
    return handle;
  }
  if (op === 4) {
    delete os.handles[machine.cpu.gpr[1] >>> 0];
    return 0;
  }
  if (op === 5) {
    const handle = os.handles[machine.cpu.gpr[1] >>> 0];
    if (!handle) throw new Error('bad handle');
    const dest = machine.cpu.gpr[2] >>> 0;
    const len = machine.cpu.gpr[3] >>> 0;
    for (let i = 0; i < len; i += 1) machine.ram.write(dest + i, handle.data[handle.offset + i] || 0, 1);
    handle.offset += len;
    return len;
  }
  if (op === 6) {
    const src = machine.cpu.gpr[2] >>> 0;
    const len = machine.cpu.gpr[3] >>> 0;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) bytes[i] = machine.ram.read(src + i, 1);
    machine.storage.fs.create(path, 1, bytes);
    return len;
  }
  if (op === 7) {
    const size = Math.max(4, machine.cpu.gpr[1] >>> 0);
    const addr = os.heap;
    os.heap = (os.heap + size + 3) & ~3;
    return addr;
  }
  if (op === 8) {
    const addr = machine.cpu.gpr[1] >>> 0;
    const len = machine.cpu.gpr[2] >>> 0;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) bytes[i] = machine.ram.read(addr + i, 1);
    startGuest(machine, os, path || 'guest', bytes);
    return 1;
  }
  return 0;
}

function startGuest(machine, os, name, bytes) {
  const image = looksLikeSource(bytes) ? compile(new TextDecoder().decode(bytes)).bytes : bytes;
  machine.spawn(image);
  os.processes.push({
    pid: os.nextPid++,
    name,
    state: 'running',
    mode: 'user',
    start: machine.timer.ticks || 0,
    cycles: machine.cpu.cycles || 0,
    memory: 0x40000,
    pc: 0x40000,
    bytes: image.length,
    exit: null
  });
  notify(machine, os, `OPEN ${name}`);
}

function runShell(machine, os, raw) {
  const parts = parseArgs(raw);
  const name = (parts[0] || '').toUpperCase();
  const arg = parts[1] || '';
  os.shellHist.push(raw);
  if (os.shellHist.length > 32) os.shellHist.shift();
  os.shellHistAt = os.shellHist.length;
  if (!name) return;
  if (name === 'HELP') {
    os.shellOut = COMMANDS.join(' ');
    return;
  }
  if (name === 'INFO') {
    os.shellOut = `GOTHAM OS STAGE ${machine.system.stage} 320x200 WAYNE-32`;
    return;
  }
  if (name === 'VERSION') {
    os.shellOut = `BATCOMPUTER ${VERSION_LABEL}\nHISTORY /history/`;
    return;
  }
  if (name === 'LS') {
    os.shellOut = listDir(machine, os).map((item) => item.name).join(' ') || '(empty)';
    return;
  }
  if (name === 'PWD') {
    os.shellOut = `/${os.cwd}`;
    return;
  }
  if (name === 'CD') {
    if (!arg || arg === '/') os.cwd = '';
    else {
      const next = resolvePath(os, arg);
      const entry = machine.storage.fs.find(next);
      if (!entry || entry.type !== 2) throw new Error(`no directory ${arg}`);
      os.cwd = next;
    }
    os.shellOut = `/${os.cwd}`;
    return;
  }
  if (name === 'CAT') {
    if (!arg) throw new Error('CAT needs a file');
    const data = machine.storage.fs.readFile(resolvePath(os, arg));
    os.shellOut = isText(data) ? new TextDecoder().decode(data) : `${arg} ${data.length} bytes`;
    return;
  }
  if (name === 'MKDIR') {
    if (!arg) throw new Error('MKDIR needs a name');
    machine.storage.fs.create(resolvePath(os, arg), 2, new Uint8Array());
    os.shellOut = `created ${arg}`;
    notify(machine, os, `CREATED ${arg}`);
    return;
  }
  if (name === 'WRITE') {
    if (!arg) throw new Error('WRITE needs a file name');
    machine.storage.fs.create(resolvePath(os, arg), 1, new TextEncoder().encode(parts.slice(2).join(' ')));
    os.shellOut = `wrote ${arg}`;
    notify(machine, os, `SAVED ${arg}`);
    return;
  }
  if (name === 'TOUCH') {
    if (!arg) throw new Error('TOUCH needs a file');
    if (!machine.storage.fs.find(resolvePath(os, arg))) machine.storage.fs.create(resolvePath(os, arg), 1, new Uint8Array());
    os.shellOut = `touched ${arg}`;
    return;
  }
  if (name === 'DELETE') {
    if (!arg) throw new Error('DELETE needs a name');
    const path = resolvePath(os, arg);
    const entry = machine.storage.fs.find(path);
    if (!entry) throw new Error(`missing ${arg}`);
    if (entry.type === 2 && machine.storage.fs.children(path).length) throw new Error('directory not empty');
    machine.storage.fs.delete(path);
    os.shellOut = `deleted ${arg}`;
    return;
  }
  if (name === 'RENAME') {
    if (!parts[2]) throw new Error('RENAME needs two names');
    machine.storage.fs.rename(resolvePath(os, arg), parts[2]);
    os.shellOut = `renamed ${arg}`;
    return;
  }
  if (name === 'COPY') {
    if (!parts[2]) throw new Error('COPY needs two names');
    machine.storage.fs.copy(resolvePath(os, arg), resolvePath(os, parts[2]));
    os.shellOut = `copied ${arg}`;
    return;
  }
  if (name === 'MOVE') {
    if (!parts[2]) throw new Error('MOVE needs two names');
    machine.storage.fs.move(resolvePath(os, arg), resolvePath(os, parts[2]));
    os.shellOut = `moved ${arg}`;
    return;
  }
  if (name === 'RUN') {
    if (!arg) throw new Error('RUN needs a file');
    const data = machine.storage.fs.readFile(resolvePath(os, arg));
    startGuest(machine, os, arg, data);
    os.shellOut = `running ${arg}`;
    return;
  }
  if (name === 'CLEAR') {
    os.shellOut = '';
    return;
  }
  if (name === 'PS') {
    os.shellOut = os.processes.map((item) => `${item.pid} ${item.name} ${item.state}`).join('\n');
    return;
  }
  if (name === 'KILL') {
    const pid = Number(arg);
    const proc = os.processes.find((item) => item.pid === pid);
    if (!proc || proc.pid === 0) throw new Error('cannot kill that process');
    proc.state = 'killed';
    proc.exit = 1;
    machine.ram.write(0x00038104, 1);
    os.shellOut = `killed ${pid}`;
    return;
  }
  if (name === 'MEM') {
    os.shellOut = `RAM ${RAM_SIZE} HEAP ${os.heap - HEAP_BASE}`;
    return;
  }
  if (name === 'CPU') {
    os.shellOut = `PC ${machine.cpu.pc.toString(16)} RET ${machine.cpu.retired} ${machine.cpu.mode}`;
    return;
  }
  if (name === 'DISK') {
    const disk = diskStats(machine);
    os.shellOut = `USED ${disk.used} FREE ${disk.free}`;
    return;
  }
  if (name === 'GPU') {
    os.shellOut = `FRAME ${machine.gpu.frame} ${machine.gpu.width}x${machine.gpu.height}`;
    return;
  }
  if (name === 'REBOOT') {
    const disk = machine.storage.disk.slice();
    machine.powerOn({ diskImage: disk });
    machine.runUntilDesktop();
    return;
  }
  if (name === 'SHUTDOWN') {
    machine.resetDevices();
    return;
  }
  const guess = COMMANDS.find((item) => item.startsWith(name));
  throw new Error(guess ? `unknown ${name}, try ${guess}` : `unknown command ${name}`);
}

function handleAppKey(machine, os, app, key, mods) {
  if (key === 0xF1 || ((key === 72 || key === 104) && (mods & 2))) {
    os.helpTopic = app;
    requestOpen(machine, 10);
    return;
  }
  if (app === 1) {
    os.guestOut = '';
    if (key === 8) os.shellLine = os.shellLine.slice(0, -1);
    else if (key === 13) {
      machine.ram.write(SHELL_FLAG, 1);
      writeStr(machine, CMD_BUF, os.shellLine, 80);
    } else if (key === 38) {
      os.shellHistAt = Math.max(0, os.shellHistAt - 1);
      os.shellLine = os.shellHist[os.shellHistAt] || os.shellLine;
    } else if (key === 40) {
      os.shellHistAt = Math.min(os.shellHist.length, os.shellHistAt + 1);
      os.shellLine = os.shellHist[os.shellHistAt] || '';
    } else if (key >= 32) os.shellLine = `${os.shellLine}${String.fromCharCode(key)}`.slice(0, 72);
    writeStr(machine, CMD_BUF, os.shellLine, 80);
    machine.ram.write(SHELL_LEN, os.shellLine.length);
    return;
  }
  if (app === 2) applyCalcKey(machine, os, key);
  if (app === 3) {
    const files = listDir(machine, os);
    if (key === 8) goUp(os);
    if (key === 40) os.filesIndex = Math.min(Math.max(files.length - 1, 0), os.filesIndex + 1);
    if (key === 38) os.filesIndex = Math.max(0, os.filesIndex - 1);
    if ((key === 13 || key === 69 || key === 101) && files[os.filesIndex]) openFileItem(machine, os, files[os.filesIndex]);
    if (key === 78 || key === 110) {
      machine.storage.fs.create(resolvePath(os, `DIR${files.length + 1}`), 2, new Uint8Array());
      notify(machine, os, 'FOLDER CREATED');
    }
    if (key === 68 || key === 100) {
      machine.storage.fs.create(resolvePath(os, `DOC${files.length + 1}.TXT`), 1, new Uint8Array());
      notify(machine, os, 'DOCUMENT CREATED');
    }
    if (key === 46 || key === 127) {
      const item = files[os.filesIndex];
      if (item) {
        machine.storage.fs.delete(resolvePath(os, item.name));
        notify(machine, os, `DELETED ${item.name}`);
      }
    }
    if (key === 47) os.filesSearch = '';
    if (key === 49) os.filesSort = 'name';
    if (key === 50) os.filesSort = 'type';
    if (key === 51) os.filesSort = 'size';
  }
  if (app === 4) {
    if ((mods & 2) && (key === 19 || key === 83 || key === 115)) {
      os.editor.confirm = true;
      return;
    }
    if (os.editor.confirm) {
      if (key === 89 || key === 121 || key === 13) saveEditor(machine, os);
      if (key === 78 || key === 110 || key === 27) os.editor.confirm = false;
      return;
    }
    if ((mods & 2) && (key === 26 || key === 90 || key === 122)) {
      os.editor.redo.push(os.editor.text);
      os.editor.text = os.editor.undo.pop() || os.editor.text;
      return;
    }
    if ((mods & 2) && (key === 25 || key === 89 || key === 121)) {
      os.editor.undo.push(os.editor.text);
      os.editor.text = os.editor.redo.pop() || os.editor.text;
      return;
    }
    os.editor.undo.push(os.editor.text);
    if (os.editor.undo.length > 40) os.editor.undo.shift();
    os.editor.redo = [];
    os.editor.dirty = true;
    if (key === 13) os.editor.text += '\n';
    else if (key === 8) os.editor.text = os.editor.text.slice(0, -1);
    else if (key >= 32) os.editor.text += String.fromCharCode(key);
  }
  if (app === 5 && (key === 75 || key === 107)) {
    const guest = [...os.processes].reverse().find((item) => item.pid && item.state === 'running');
    if (guest) {
      guest.state = 'killed';
      machine.ram.write(0x00038104, 1);
    }
  }
  if (app === 7) {
    if (key === 38) os.settingsIndex = Math.max(0, os.settingsIndex - 1);
    if (key === 40) os.settingsIndex = Math.min(3, os.settingsIndex + 1);
    if (key === 13) cycleSetting(os, os.settingsIndex);
    if (key === 83 || key === 115) {
      saveSettings(machine, os);
      notify(machine, os, 'SETTINGS SAVED');
    }
  }
  if (app === 8) {
    if (key === 40) os.hardIndex = Math.min(14, os.hardIndex + 1);
    if (key === 38) os.hardIndex = Math.max(0, os.hardIndex - 1);
    if (key === 13) {
      const parts = ['cpu', 'gpu', 'ram', 'rom', 'batvault', 'batboard', 'dma', 'irq', 'monitor', 'keyboard', 'mouse', 'audio', 'network', 'power', 'cooling'];
      writeStr(machine, LAB_NAME, parts[os.hardIndex], 24);
      machine.ram.write(LAB_REQ, 1);
    }
  }
  if (app === 9) {
    if (key === 67 || key === 99) compileLabs(machine, os);
    else if (key === 82 || key === 114) runLabs(machine, os);
    else if (key === 83 || key === 115) saveLabs(machine, os);
    else if (key === 8) os.labs.source = os.labs.source.slice(0, -1);
    else if (key === 13) os.labs.source += '\n';
    else if (key >= 32) os.labs.source += String.fromCharCode(key);
  }
  if (app === 11 && key === 13) {
    os.welcomeStep += 1;
    if (os.welcomeStep > 4) {
      os.settings.welcome = 1;
      saveSettings(machine, os);
      requestClose(machine, 11);
    }
  }
  if (app === 12 && (key === 13 || key === 89 || key === 121)) machine.resetDevices();
}

export function noteGuestExit(machine) {
  const running = [...(machine.os?.processes || [])].reverse().find((item) => item.state === 'running' && item.pid !== 0);
  if (running) {
    running.state = 'exited';
    running.exit = 0;
    running.pc = machine.cpu.pc;
  }
  if (machine.os) notify(machine, machine.os, 'PROGRAM EXITED');
}

export { COMMANDS };

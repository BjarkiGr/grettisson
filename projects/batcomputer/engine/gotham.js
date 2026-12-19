/** GOTHAM OS services requested by the kernel through RAM mailboxes. */

import { compile } from './batscript.js';

export const FS_OP = 0x00038500;
export const FS_STATUS = 0x00038504;
export const SHELL_FLAG = 0x00038508;
export const FS_RESULT = 0x0003850c;
export const FS_PATH = 0x00038510;
export const APP = 0x00038230;
export const KEY = 0x00038200;
export const CONSOLE = 0x0003a000;
export const CMD_BUF = 0x00038310;
const HEAP_BASE = 0x0004a000;

function readStr(machine, addr, max = 64) {
  let text = '';
  for (let i = 0; i < max; i += 1) {
    const ch = machine.ram.read(addr + i, 1);
    if (!ch) break;
    text += String.fromCharCode(ch);
  }
  return text;
}

function writeStr(machine, addr, text, max = 240) {
  const value = String(text).slice(0, max - 1);
  for (let i = 0; i < value.length; i += 1) machine.ram.write(addr + i, value.charCodeAt(i), 1);
  machine.ram.write(addr + value.length, 0, 1);
}

export function createOsState() {
  return {
    cwd: '',
    handles: {},
    nextHandle: 3,
    heap: HEAP_BASE,
    calc: { acc: 0, op: null, entry: '0' },
    editor: { path: 'README', text: '', loaded: false },
    filesIndex: 0,
    processes: [],
    nextPid: 1
  };
}

function resolvePath(os, name) {
  if (!name) return os.cwd;
  if (name.startsWith('/')) return name.slice(1);
  return os.cwd ? `${os.cwd}/${name}` : name;
}

function listDir(machine, os) {
  const parent = os.cwd ? ((machine.storage.fs.find(os.cwd)?.index ?? -1) + 1) : 0;
  return machine.storage.fs.entries().filter((item) => item.parent === parent);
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

export function serviceOs(machine) {
  if (!machine.os) machine.os = createOsState();
  const os = machine.os;
  const ram = machine.ram;
  if (ram.read(SHELL_FLAG)) {
    ram.write(SHELL_FLAG, 0);
    try {
      runShell(machine, os, readStr(machine, CMD_BUF, 48).trim());
    } catch (err) {
      writeStr(machine, CONSOLE, String(err.message || err));
    }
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
      writeStr(machine, CONSOLE, String(err.message || err));
    }
  }
  const app = ram.read(APP);
  const key = ram.read(KEY);
  if (key && app >= 2) {
    ram.write(KEY, 0);
    handleAppKey(machine, os, app, key);
  }
  if (app === 2) writeStr(machine, CONSOLE, `CALC ${os.calc.entry}`);
  if (app === 3) {
    const files = listDir(machine, os);
    writeStr(machine, CONSOLE, files.map((item, i) => `${i === os.filesIndex ? '>' : ' '} ${item.name}`).join('\n') || '(empty)');
  }
  if (app === 4) {
    if (!os.editor.loaded) {
      try { os.editor.text = new TextDecoder().decode(machine.storage.fs.readFile(os.editor.path)); } catch { os.editor.text = ''; }
      os.editor.loaded = true;
    }
    writeStr(machine, CONSOLE, os.editor.text.slice(0, 200) || '(empty editor)');
  }
  if (app === 5) {
    writeStr(machine, CONSOLE, os.processes.map((item) => `${item.pid} ${item.name} ${item.state}`).join('\n') || 'no guest processes');
  }
  if (app === 6) {
    writeStr(machine, CONSOLE, `STAGE ${machine.system.stage} PC ${machine.cpu.pc.toString(16)} MODE ${machine.cpu.mode}`);
  }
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
  os.processes.push({ pid: os.nextPid++, name, state: 'running', bytes: image.length });
}

function runShell(machine, os, raw) {
  const parts = raw.split(/\s+/).filter(Boolean);
  const name = (parts[0] || '').toUpperCase();
  const arg = parts.slice(1).join(' ');
  if (!name || name === 'HELP' || name === 'INFO') {
    writeStr(machine, CONSOLE, 'HELP LS CD CAT MKDIR WRITE DELETE RUN CLEAR INFO REBOOT SHUTDOWN');
    return;
  }
  if (name === 'LS') {
    writeStr(machine, CONSOLE, listDir(machine, os).map((item) => item.name).join(' ') || '(empty)');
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
    writeStr(machine, CONSOLE, os.cwd || '/');
    return;
  }
  if (name === 'CAT') {
    const data = machine.storage.fs.readFile(resolvePath(os, arg));
    writeStr(machine, CONSOLE, new TextDecoder().decode(data));
    return;
  }
  if (name === 'MKDIR') {
    machine.storage.fs.create(resolvePath(os, arg), 2, new Uint8Array());
    writeStr(machine, CONSOLE, `created ${arg}`);
    return;
  }
  if (name === 'WRITE') {
    const file = parts[1];
    if (!file) throw new Error('WRITE needs a file name');
    machine.storage.fs.create(resolvePath(os, file), 1, new TextEncoder().encode(parts.slice(2).join(' ')));
    writeStr(machine, CONSOLE, `wrote ${file}`);
    return;
  }
  if (name === 'DELETE') {
    machine.storage.fs.delete(resolvePath(os, arg));
    writeStr(machine, CONSOLE, `deleted ${arg}`);
    return;
  }
  if (name === 'RUN') {
    const data = machine.storage.fs.readFile(resolvePath(os, arg));
    startGuest(machine, os, arg, data);
    writeStr(machine, CONSOLE, `running ${arg}`);
    return;
  }
  if (name === 'CLEAR') {
    writeStr(machine, CONSOLE, '');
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
  writeStr(machine, CONSOLE, `unknown command ${name}`);
}

function handleAppKey(machine, os, app, key) {
  if (app === 2) {
    if (key >= 48 && key <= 57) os.calc.entry = os.calc.entry === '0' ? String(key - 48) : `${os.calc.entry}${key - 48}`;
    if (key === 43 || key === 45 || key === 42 || key === 47) {
      os.calc.acc = Number(os.calc.entry);
      os.calc.op = String.fromCharCode(key);
      os.calc.entry = '0';
    }
    if (key === 13 || key === 61) {
      const right = Number(os.calc.entry);
      if (os.calc.op === '+') os.calc.acc += right;
      if (os.calc.op === '-') os.calc.acc -= right;
      if (os.calc.op === '*') os.calc.acc *= right;
      if (os.calc.op === '/') os.calc.acc = right ? os.calc.acc / right : 0;
      os.calc.entry = String(os.calc.acc);
      os.calc.op = null;
    }
    if (key === 8 || key === 67) os.calc.entry = '0';
  }
  if (app === 3) {
    const files = listDir(machine, os);
    if (key === 40 || key === 83) os.filesIndex = Math.min(Math.max(files.length - 1, 0), os.filesIndex + 1);
    if (key === 38 || key === 87) os.filesIndex = Math.max(0, os.filesIndex - 1);
    if ((key === 13 || key === 69) && files[os.filesIndex]) {
      const item = files[os.filesIndex];
      if (item.type === 2) {
        os.cwd = resolvePath(os, item.name);
        os.filesIndex = 0;
      } else {
        writeStr(machine, CONSOLE, new TextDecoder().decode(machine.storage.fs.readFile(resolvePath(os, item.name))));
      }
    }
  }
  if (app === 4) {
    if (key === 8) os.editor.text = os.editor.text.slice(0, -1);
    else if (key === 13) {
      machine.storage.fs.create(os.editor.path, 1, new TextEncoder().encode(os.editor.text));
      writeStr(machine, CONSOLE, `saved ${os.editor.path}`);
    } else if (key >= 32) os.editor.text += String.fromCharCode(key);
  }
  if (app === 7 && (key === 13 || key === 89)) machine.resetDevices();
}

export function noteGuestExit(machine) {
  const running = [...(machine.os?.processes || [])].reverse().find((item) => item.state === 'running');
  if (running) running.state = 'exited';
}

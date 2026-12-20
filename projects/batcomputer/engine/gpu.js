import { STATUS, MMIO, FB_WIDTH, FB_HEIGHT, FB_BYTES, IRQ, VRAM_SIZE } from './constants.js';
import { Component } from './component.js';
import { FONT } from './font.js';

const CMD = {
  CLEAR: 1,
  PIXEL: 2,
  LINE: 3,
  RECT: 4,
  FILLED_RECT: 5,
  TRIANGLE: 6,
  FILLED_TRIANGLE: 7,
  BLIT: 8,
  TEXT: 9,
  GLYPH: 10,
  PRESENT: 11
};

export class BatVision extends Component {
  constructor(irq, ram) {
    super({
      id: 'gpu',
      name: 'BAT-VISION',
      type: 'gpu',
      config: { width: FB_WIDTH, height: FB_HEIGHT, format: 'RGBA32' }
    });
    this.irq = irq;
    this.ram = ram;
    this.vram = new Uint8Array(VRAM_SIZE);
    this.front = new Uint8ClampedArray(FB_BYTES);
    this.back = new Uint8ClampedArray(FB_BYTES);
    this.queue = [];
    this.frame = 0;
    this.lastCommand = null;
    this.pixelLog = new Map();
    this.tracePixels = false;
    this.width = FB_WIDTH;
    this.height = FB_HEIGHT;
    this.dirty = null;
    this.dirtyPixels = 0;
    this.generation = 0;
    this.hashCache = '';
    this.hashGeneration = -1;
    this.slot = [0, 0, 0, 0, 0, 0, 0];
    this.colorSet = false;
    this.lastPresent = 0;
  }

  reset() {
    super.reset();
    this.vram.fill(0);
    this.front.fill(0);
    this.back.fill(0);
    this.queue = [];
    this.frame = 0;
    this.lastCommand = null;
    this.pixelLog.clear();
    this.dirty = null;
    this.dirtyPixels = 0;
    this.generation = 0;
    this.hashCache = '';
    this.hashGeneration = -1;
    this.slot = [0, 0, 0, 0, 0, 0, 0];
    this.colorSet = false;
    this.lastPresent = 0;
  }

  markDirty(x, y, w = 1, h = 1) {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.width, (x | 0) + w);
    const y1 = Math.min(this.height, (y | 0) + h);
    if (x1 <= x0 || y1 <= y0) return;
    if (!this.dirty) this.dirty = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    else {
      const dx1 = Math.max(this.dirty.x + this.dirty.w, x1);
      const dy1 = Math.max(this.dirty.y + this.dirty.h, y1);
      this.dirty.x = Math.min(this.dirty.x, x0);
      this.dirty.y = Math.min(this.dirty.y, y0);
      this.dirty.w = dx1 - this.dirty.x;
      this.dirty.h = dy1 - this.dirty.y;
    }
    this.dirtyPixels += (x1 - x0) * (y1 - y0);
  }

  takeDirty() {
    const dirty = this.dirty;
    const pixels = this.dirtyPixels;
    this.dirty = null;
    this.dirtyPixels = 0;
    return { dirty, pixels, generation: this.generation };
  }

  contains(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  addressOf(x, y) {
    return ((y * this.width + x) * 4) >>> 0;
  }

  setPixel(x, y, color) {
    if (!this.contains(x | 0, y | 0)) return false;
    const ix = x | 0;
    const iy = y | 0;
    const at = this.addressOf(ix, iy);
    const c = color >>> 0;
    this.back[at] = (c >>> 16) & 255;
    this.back[at + 1] = (c >>> 8) & 255;
    this.back[at + 2] = c & 255;
    this.back[at + 3] = (c >>> 24) & 255 || 255;
    this.vram[at] = this.back[at];
    this.vram[at + 1] = this.back[at + 1];
    this.vram[at + 2] = this.back[at + 2];
    this.vram[at + 3] = this.back[at + 3];
    this.markDirty(ix, iy);
    if (this.tracePixels) {
      this.pixelLog.set(`${ix},${iy}`, { command: this.lastCommand, frame: this.frame, cycle: this.machine?.cpu?.cycles || 0 });
    }
    return true;
  }

  getPixel(x, y) {
    if (!this.contains(x, y)) return null;
    const at = this.addressOf(x, y);
    const r = this.front[at];
    const g = this.front[at + 1];
    const b = this.front[at + 2];
    const a = this.front[at + 3];
    return { x, y, r, g, b, a, hex: `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`, address: at, meta: this.pixelLog.get(`${x},${y}`) || null };
  }

  clear(color) {
    const c = color >>> 0;
    const r = (c >>> 16) & 255;
    const g = (c >>> 8) & 255;
    const b = c & 255;
    const a = (c >>> 24) & 255 || 255;
    for (let at = 0; at < this.back.length; at += 4) {
      this.back[at] = r;
      this.back[at + 1] = g;
      this.back[at + 2] = b;
      this.back[at + 3] = a;
    }
    this.vram.set(this.back.subarray(0, this.back.length));
    this.markDirty(0, 0, this.width, this.height);
    if (this.tracePixels) {
      for (let y = 0; y < this.height; y += 1) {
        for (let x = 0; x < this.width; x += 1) {
          this.pixelLog.set(`${x},${y}`, { command: this.lastCommand, frame: this.frame, cycle: this.machine?.cpu?.cycles || 0 });
        }
      }
    }
  }

  line(x0, y0, x1, y1, color) {
    let x = x0 | 0;
    let y = y0 | 0;
    const dx = Math.abs(x1 - x);
    const dy = Math.abs(y1 - y);
    const sx = x < x1 ? 1 : -1;
    const sy = y < y1 ? 1 : -1;
    let err = dx - dy;
    for (let n = 0; n < 2000; n += 1) {
      this.setPixel(x, y, color);
      if (x === (x1 | 0) && y === (y1 | 0)) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  rect(x, y, w, h, color, filled) {
    for (let yy = 0; yy < h; yy += 1) {
      for (let xx = 0; xx < w; xx += 1) {
        if (filled || xx === 0 || yy === 0 || xx === w - 1 || yy === h - 1) this.setPixel(x + xx, y + yy, color);
      }
    }
  }

  triangle(x0, y0, x1, y1, x2, y2, color, filled) {
    this.line(x0, y0, x1, y1, color);
    this.line(x1, y1, x2, y2, color);
    this.line(x2, y2, x0, y0, color);
    if (!filled) return;
    const minY = Math.max(0, Math.min(y0, y1, y2));
    const maxY = Math.min(this.height - 1, Math.max(y0, y1, y2));
    for (let y = minY; y <= maxY; y += 1) {
      const xs = [];
      edge(y0, x0, y1, x1, y, xs);
      edge(y1, x1, y2, x2, y, xs);
      edge(y2, x2, y0, x0, y, xs);
      if (xs.length >= 2) {
        xs.sort((a, b) => a - b);
        for (let x = xs[0]; x <= xs[xs.length - 1]; x += 1) this.setPixel(x, y, color);
      }
    }
  }

  text(x, y, color, str) {
    let cx = x | 0;
    let cy = y | 0;
    const origin = x | 0;
    for (const ch of str) {
      if (ch === '\n') {
        cx = origin;
        cy += 8;
        continue;
      }
      this.glyph(cx, cy, color, ch.charCodeAt(0));
      cx += 8;
      if (cx + 8 > this.width) {
        cx = origin;
        cy += 8;
      }
    }
  }

  glyph(x, y, color, code) {
    const glyph = FONT[code] || FONT[32];
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        if ((glyph[row] >> (7 - col)) & 1) this.setPixel(x + col, y + row, color);
      }
    }
  }

  present() {
    this.front.set(this.back);
    this.frame += 1;
    this.lastPresent = this.frame;
    this.generation += 1;
    this.markDirty(0, 0, this.width, this.height);
    this.irq?.raise(IRQ.GPU, 'gpu');
    this.status = STATUS.IDLE;
  }

  frameHash() {
    if (this.hashCache && this.hashGeneration === this.generation) return this.hashCache;
    let hash = 2166136261;
    const buf = this.front;
    for (let i = 0; i < buf.length; i += 1) {
      hash ^= buf[i];
      hash = Math.imul(hash, 16777619);
    }
    this.hashCache = (hash >>> 0).toString(16).padStart(8, '0');
    this.hashGeneration = this.generation;
    return this.hashCache;
  }

  setResolution(width, height) {
    const w = Math.max(16, Math.min(640, width | 0));
    const h = Math.max(16, Math.min(400, height | 0));
    if (w * h * 4 > this.vram.length) throw new Error('resolution exceeds VRAM');
    this.width = w;
    this.height = h;
    this.front = new Uint8ClampedArray(w * h * 4);
    this.back = new Uint8ClampedArray(w * h * 4);
    this.config.width = w;
    this.config.height = h;
    this.markDirty(0, 0, w, h);
  }

  submit(command) {
    this.queue.push(command);
    this.lastCommand = command;
    this.status = STATUS.ACTIVE;
  }

  process(limit = 64) {
    let n = 0;
    while (this.queue.length && n < limit) {
      const cmd = this.queue.shift();
      this.lastCommand = cmd;
      this.exec(cmd);
      n += 1;
    }
    return n;
  }

  exec(cmd) {
    switch (cmd.op) {
      case CMD.CLEAR: this.clear(cmd.color); break;
      case CMD.PIXEL: this.setPixel(cmd.x, cmd.y, cmd.color); break;
      case CMD.LINE: this.line(cmd.x, cmd.y, cmd.x2, cmd.y2, cmd.color); break;
      case CMD.RECT: this.rect(cmd.x, cmd.y, cmd.w, cmd.h, cmd.color, false); break;
      case CMD.FILLED_RECT: this.rect(cmd.x, cmd.y, cmd.w, cmd.h, cmd.color, true); break;
      case CMD.TRIANGLE: this.triangle(cmd.x, cmd.y, cmd.x2, cmd.y2, cmd.x3, cmd.y3, cmd.color, false); break;
      case CMD.FILLED_TRIANGLE: this.triangle(cmd.x, cmd.y, cmd.x2, cmd.y2, cmd.x3, cmd.y3, cmd.color, true); break;
      case CMD.TEXT: this.text(cmd.x, cmd.y, cmd.color, cmd.text || ''); break;
      case CMD.GLYPH: this.glyph(cmd.x, cmd.y, cmd.color, cmd.code || 65); break;
      case CMD.PRESENT: this.present(); break;
      default: break;
    }
  }

  commandFromWords(words) {
    const op = words[0] & 0xff;
    return {
      op,
      x: words[1] | 0,
      y: words[2] | 0,
      x2: words[3] | 0,
      y2: words[4] | 0,
      w: words[3] | 0,
      h: words[4] | 0,
      color: words[5] >>> 0,
      code: words[3] | 0,
      text: words.text || ''
    };
  }

  read(addr) {
    const off = (addr >>> 0) - MMIO.GPU;
    if (off === 0) return this.queue.length;
    if (off === 4) return this.frame;
    if (off === 8) return this.width;
    if (off === 12) return this.height;
    return 0;
  }

  write(addr, value) {
    const off = (addr >>> 0) - MMIO.GPU;
    if (!this.slot) this.slot = [0, 0, 0, 0, 0, 0, 0];
    this.slot[off / 4] = value >>> 0;
    if (off === 20) this.colorSet = true;
    if (off === 24) {
      const words = [0, 1, 2, 3, 4, 5, 6].map((index) => this.slot[index] >>> 0);
      const cmd = this.commandFromWords(words);
      if ((cmd.op === CMD.TEXT || cmd.op === CMD.GLYPH) && !this.colorSet && !cmd.color) {
        cmd.color = 0x00e8eaed;
      }
      if (cmd.op === CMD.TEXT && this.ram && words[6]) {
        let text = '';
        for (let i = 0; i < 220; i += 1) {
          const ch = this.ram.read((words[6] + i) >>> 0, 1);
          if (!ch) break;
          text += String.fromCharCode(ch);
        }
        cmd.text = text;
      }
      this.submit(cmd);
      this.process(1);
      this.slot = [0, 0, 0, 0, 0, 0, 0];
      this.colorSet = false;
    }
  }

  inspect() {
    return {
      ...super.inspect(),
      frame: this.frame,
      lastPresent: this.lastPresent,
      queue: this.queue.length,
      lastCommand: this.lastCommand,
      vram: this.vram.length,
      resolution: `${this.width}x${this.height}`,
      hash: this.frameHash(),
      dirty: this.dirty,
      display: this.frame ? 'presenting' : 'blank',
      width: this.width,
      height: this.height,
      slot: this.slot.slice(),
      colorSet: this.colorSet,
      frontBytes: this.front.length,
      backBytes: this.back.length
    };
  }

  preview(cols = 40, rows = 25) {
    const pixels = [];
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const sx = Math.min(this.width - 1, Math.floor((x + 0.5) * this.width / cols));
        const sy = Math.min(this.height - 1, Math.floor((y + 0.5) * this.height / rows));
        const i = (sy * this.width + sx) * 4;
        pixels.push([this.front[i], this.front[i + 1], this.front[i + 2]]);
      }
    }
    return { cols, rows, pixels };
  }
}

function edge(y0, x0, y1, x1, y, xs) {
  if ((y < y0 && y < y1) || (y > y0 && y > y1) || y0 === y1) return;
  const t = (y - y0) / (y1 - y0);
  xs.push(Math.round(x0 + t * (x1 - x0)));
}

export { CMD };

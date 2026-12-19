/** BATCOMPUTER machine constants. Educational model, not a physical PC. */

export const RAM_SIZE = 1024 * 1024;
export const ROM_SIZE = 64 * 1024;
export const DISK_SIZE = 8 * 1024 * 1024;
export const SECTOR_SIZE = 512;
export const VRAM_SIZE = 512 * 1024;
export const FB_WIDTH = 320;
export const FB_HEIGHT = 200;
export const FB_BPP = 4;
export const FB_BYTES = FB_WIDTH * FB_HEIGHT * FB_BPP;

export const ROM_BASE = 0x00000000;
export const RAM_BASE = 0x00010000;
export const MMIO_BASE = 0x00f00000;

export const MMIO = {
  GPU: 0x00f00000,
  KEYBOARD: 0x00f01000,
  MOUSE: 0x00f02000,
  TIMER: 0x00f03000,
  STORAGE: 0x00f04000,
  AUDIO: 0x00f05000,
  NETWORK: 0x00f06000,
  IRQ: 0x00f07000,
  DMA: 0x00f08000,
  POWER: 0x00f09000,
  SYSTEM: 0x00f0a000
};

export const IRQ = {
  TIMER: 0,
  KEYBOARD: 1,
  MOUSE: 2,
  STORAGE: 3,
  GPU: 4,
  DEVICE: 5
};

export const STATUS = {
  OFFLINE: 'Offline',
  INITIALISING: 'Initialising',
  IDLE: 'Idle',
  ACTIVE: 'Active',
  WAITING: 'Waiting',
  ERROR: 'Error',
  DISABLED: 'Disabled'
};

export const FLAG = {
  Z: 1 << 0,
  N: 1 << 1,
  C: 1 << 2,
  V: 1 << 3,
  I: 1 << 4,
  S: 1 << 5
};

export const SYSCALL = {
  EXIT: 0,
  WRITE: 1,
  READ: 2,
  OPEN: 3,
  CLOSE: 4,
  FREAD: 5,
  FWRITE: 6,
  ALLOC: 7,
  SPAWN: 8,
  GPU: 9,
  KEY: 10,
  MOUSE: 11,
  AUDIO: 12,
  TIME: 13,
  SLEEP: 14,
  YIELD: 15
};

export function inRange(addr, base, size) {
  return addr >= base && addr < base + size;
}

export function u32(n) {
  return n >>> 0;
}

export function i32(n) {
  return n | 0;
}

export function sext(value, bits) {
  const shift = 32 - bits;
  return (value << shift) >> shift;
}

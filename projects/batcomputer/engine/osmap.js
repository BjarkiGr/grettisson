/** GOTHAM OS RAM mailboxes shared by the kernel and host-assisted services. */

export const KEY = 0x00038200;
export const MODS = 0x00038204;
export const KEY_PENDING = 0x00038208;
export const MOUSE = 0x00038210;
export const WHEEL = 0x0003821c;
export const CLICK_LATCH = 0x00038220;
export const RIGHT_LATCH = 0x00038224;
export const DRAG = 0x00038228;
export const APP = 0x00038230;
export const CLICK_X = 0x00038240;
export const CLICK_Y = 0x00038244;
export const CLICK_PENDING = 0x00038248;
export const MENU = 0x0003824c;
export const OPEN_MASK = 0x00038250;
export const CTX = 0x00038254;
export const SHELL_LEN = 0x00038300;
export const CMD_BUF = 0x00038310;
export const FS_OP = 0x00038500;
export const FS_STATUS = 0x00038504;
export const SHELL_FLAG = 0x00038508;
export const FS_RESULT = 0x0003850c;
export const FS_PATH = 0x00038510;
export const CALC_OP = 0x00038520;
export const CALC_A = 0x00038524;
export const CALC_B = 0x00038528;
export const CALC_RES = 0x0003852c;
export const CALC_DONE = 0x00038530;
export const WIN = 0x00038600;
export const OPEN_REQ = 0x00038790;
export const CLOSE_REQ = 0x00038794;
export const LAB_REQ = 0x00038798;
export const LAB_NAME = 0x000387a0;
export const CPU_ACT = 0x000387c0;
export const MEM_ACT = 0x000387c4;
export const GPU_ACT = 0x000387c8;
export const DSK_ACT = 0x000387cc;
export const TMP_ACT = 0x000387d0;
export const CONSOLE = 0x0003a000;
export const TITLE = 0x0003a100;
export const CLOCK = 0x0003a140;
export const NOTIFY = 0x0003a240;
export const BUF = 0x0003b000;
export const BUF_STRIDE = 0x180;
export const HEAP_BASE = 0x0004a000;

export const APPS = {
  1: { id: 1, name: 'TERMINAL', title: 'GOTHAM SHELL', exe: 'TERM' },
  2: { id: 2, name: 'CALCULATOR', title: 'CALCULATOR', exe: 'CALC' },
  3: { id: 3, name: 'FILES', title: 'BATVAULT', exe: 'FILES' },
  4: { id: 4, name: 'EDITOR', title: 'WAYNE EDITOR', exe: 'EDIT' },
  5: { id: 5, name: 'PROCESSES', title: 'PROCESSES', exe: 'PROC' },
  6: { id: 6, name: 'MONITOR', title: 'SYSTEM MONITOR', exe: 'MON' },
  7: { id: 7, name: 'SETTINGS', title: 'SETTINGS', exe: 'SET' },
  8: { id: 8, name: 'HARDWARE', title: 'HARDWARE', exe: 'HARD' },
  9: { id: 9, name: 'LABS', title: 'WAYNE LABS', exe: 'LABS' },
  10: { id: 10, name: 'HELP', title: 'HELP', exe: 'HELP' },
  11: { id: 11, name: 'WELCOME', title: 'WELCOME', exe: 'WELCOME' },
  12: { id: 12, name: 'POWER', title: 'POWER', exe: 'POWER' }
};

export const ICONS = [1, 2, 3, 4, 5, 6, 8, 9, 7, 10];

export function winAddr(app) {
  return WIN + (app - 1) * 32;
}

export function bufAddr(app) {
  return BUF + (app - 1) * BUF_STRIDE;
}

export function iconPos(index) {
  const col = index % 5;
  const row = Math.floor(index / 5);
  return { x: 10 + col * 62, y: 16 + row * 42 };
}

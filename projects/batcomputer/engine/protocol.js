/** UI ↔ simulation worker protocol. The worker owns authoritative machine state. */

export const CMD = {
  POWER_ON: 'POWER_ON',
  POWER_OFF: 'POWER_OFF',
  RUN: 'RUN',
  PAUSE: 'PAUSE',
  RESUME: 'RESUME',
  STEP: 'STEP',
  RESET: 'RESET',
  SAVE_STATE: 'SAVE_STATE',
  LOAD_STATE: 'LOAD_STATE',
  INSPECT_COMPONENT: 'INSPECT_COMPONENT',
  INSPECT_MEMORY: 'INSPECT_MEMORY',
  SET_CONFIGURATION: 'SET_CONFIGURATION',
  KEY: 'KEY',
  POINTER: 'POINTER',
  SPAWN: 'SPAWN',
  COMPILE_RUN: 'COMPILE_RUN',
  EXPORT_TRACE: 'EXPORT_TRACE',
  ATTACH: 'ATTACH',
  SET_BREAKPOINT: 'SET_BREAKPOINT',
  SET_WATCHPOINT: 'SET_WATCHPOINT',
  INSPECT_MANIFEST: 'INSPECT_MANIFEST'
};

export const EVT = {
  CPU_STATE_CHANGED: 'CPU_STATE_CHANGED',
  DEVICE_STATE_CHANGED: 'DEVICE_STATE_CHANGED',
  MEMORY_TRANSACTION: 'MEMORY_TRANSACTION',
  GPU_FRAME_READY: 'GPU_FRAME_READY',
  INTERRUPT: 'INTERRUPT',
  PROCESS_EVENT: 'PROCESS_EVENT',
  SYSTEM_ERROR: 'SYSTEM_ERROR',
  TELEMETRY: 'TELEMETRY'
};

export const PRESETS = {
  EDUCATIONAL: { batch: 8, uiHz: 12, trace: true, recordBus: true, sliceMs: 8 },
  NORMAL: { batch: 4000, uiHz: 30, trace: false, recordBus: true, sliceMs: 12 },
  FAST: { batch: 20000, uiHz: 30, trace: false, recordBus: true, sliceMs: 12 },
  MAXIMUM: { batch: 80000, uiHz: 30, trace: false, recordBus: false, sliceMs: 12 }
};

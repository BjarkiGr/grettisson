/** Component definitions derived from the installed virtual machine. The engine is the source of truth. */

import {
  RAM_SIZE, ROM_SIZE, DISK_SIZE, VRAM_SIZE, FB_WIDTH, FB_HEIGHT, SECTOR_SIZE,
  RAM_BASE, ROM_BASE, MMIO, IRQ
} from './constants.js';

export const CONNECTIONS = [
  { id: 'cpu-batboard', from: 'cpu', to: 'batboard', kind: 'control', label: 'WAYNE-32 to BATBOARD' },
  { id: 'batboard-ram', from: 'batboard', to: 'ram', kind: 'data', label: 'RAM data path' },
  { id: 'batboard-rom', from: 'batboard', to: 'rom', kind: 'address', label: 'ROM fetch path' },
  { id: 'batboard-gpu', from: 'batboard', to: 'gpu', kind: 'control', label: 'GPU MMIO' },
  { id: 'gpu-vram', from: 'gpu', to: 'vram', kind: 'data', label: 'BAT-VISION to BAT-VRAM' },
  { id: 'gpu-framebuffer', from: 'gpu', to: 'framebuffer', kind: 'data', label: 'Framebuffer present' },
  { id: 'framebuffer-display', from: 'framebuffer', to: 'display-controller', kind: 'data', label: 'Scanout' },
  { id: 'display-monitor', from: 'display-controller', to: 'monitor', kind: 'data', label: 'Monitor pixels' },
  { id: 'batboard-keyboard', from: 'batboard', to: 'keyboard', kind: 'control', label: 'Keyboard MMIO' },
  { id: 'batboard-mouse', from: 'batboard', to: 'mouse', kind: 'control', label: 'Mouse MMIO' },
  { id: 'batboard-timer', from: 'batboard', to: 'timer', kind: 'control', label: 'Timer MMIO' },
  { id: 'batboard-storage', from: 'batboard', to: 'batvault', kind: 'data', label: 'Storage MMIO' },
  { id: 'storage-controller', from: 'storage-controller', to: 'batvault', kind: 'data', label: 'Sector transfer' },
  { id: 'batboard-audio', from: 'batboard', to: 'audio', kind: 'control', label: 'Audio MMIO' },
  { id: 'batboard-network', from: 'batboard', to: 'network', kind: 'data', label: 'Isolated NIC' },
  { id: 'batboard-irq', from: 'irq', to: 'cpu', kind: 'control', label: 'Interrupt delivery' },
  { id: 'batboard-dma', from: 'dma', to: 'batboard', kind: 'data', label: 'DMA copies' },
  { id: 'batboard-memory-controller', from: 'memory-controller', to: 'ram', kind: 'address', label: 'Memory controller path' },
  { id: 'power-cpu', from: 'power', to: 'cpu', kind: 'power', label: 'CPU rail' },
  { id: 'power-gpu', from: 'power', to: 'gpu', kind: 'power', label: 'GPU rail' },
  { id: 'power-ram', from: 'power', to: 'ram', kind: 'power', label: 'RAM rail' },
  { id: 'cooling-cpu', from: 'cooling', to: 'cpu', kind: 'thermal', label: 'CPU cooling' },
  { id: 'cooling-gpu', from: 'cooling', to: 'gpu', kind: 'thermal', label: 'GPU cooling' },
  { id: 'clock-cpu', from: 'clock', to: 'cpu', kind: 'clock', label: 'Instruction clock' },
  { id: 'system-cpu', from: 'system', to: 'cpu', kind: 'control', label: 'Boot stage and interrupt enable' }
];

export const COMPONENTS = [
  { id: 'cpu', name: 'WAYNE-32', type: 'cpu', href: '/projects/batcomputer/cpu-lab/', config: { registers: 16, wordBits: 32, modes: ['supervisor', 'user'] }, capabilities: ['fetch', 'alu', 'load-store', 'syscall', 'interrupt'], mmio: null },
  { id: 'gpu', name: 'BAT-VISION', type: 'gpu', href: '/projects/batcomputer/gpu/', config: { width: FB_WIDTH, height: FB_HEIGHT, vram: VRAM_SIZE, format: 'RGBA32' }, capabilities: ['command-queue', 'clear', 'pixel', 'line', 'rect', 'triangle', 'text', 'present'], mmio: MMIO.GPU },
  { id: 'ram', name: 'RAM', type: 'memory', href: '/projects/batcomputer/memory/', config: { base: RAM_BASE, size: RAM_SIZE }, capabilities: ['read', 'write'], mmio: null },
  { id: 'rom', name: 'WAYNE BIOS ROM', type: 'firmware', href: '/projects/batcomputer/component/?id=rom', config: { base: ROM_BASE, size: ROM_SIZE }, capabilities: ['read'], mmio: null },
  { id: 'batvault', name: 'BATVAULT', type: 'storage', href: '/projects/batcomputer/storage/', config: { capacity: DISK_SIZE, sector: SECTOR_SIZE }, capabilities: ['read-sector', 'write-sector', 'filesystem'], mmio: MMIO.STORAGE },
  { id: 'vram', name: 'BAT-VRAM', type: 'memory', href: '/projects/batcomputer/component/?id=vram', config: { size: VRAM_SIZE }, capabilities: ['pixel-store'], mmio: null },
  { id: 'framebuffer', name: 'Framebuffer', type: 'display', href: '/projects/batcomputer/monitor/', config: { width: FB_WIDTH, height: FB_HEIGHT, bpp: 4 }, capabilities: ['double-buffer', 'present'], mmio: null },
  { id: 'memory-controller', name: 'Memory controller', type: 'controller', href: '/projects/batcomputer/component/?id=memory-controller', config: { latency: 1 }, capabilities: ['queue', 'latency'], mmio: null },
  { id: 'dma', name: 'DMA controller', type: 'controller', href: '/projects/batcomputer/component/?id=dma', config: { chunk: 64 }, capabilities: ['block-copy'], mmio: MMIO.DMA },
  { id: 'irq', name: 'Interrupt controller', type: 'controller', href: '/projects/batcomputer/component/?id=irq', config: { vectors: Object.keys(IRQ).length }, capabilities: ['raise', 'mask', 'pending'], mmio: MMIO.IRQ },
  { id: 'batboard', name: 'BATBOARD', type: 'motherboard', href: '/projects/batcomputer/motherboard/', config: { history: 4000 }, capabilities: ['decode', 'transact', 'record'], mmio: null },
  { id: 'address-bus', name: 'Address bus', type: 'bus', href: '/projects/batcomputer/component/?id=address-bus', config: { bits: 32 }, capabilities: ['select-target'], mmio: null },
  { id: 'data-bus', name: 'Data bus', type: 'bus', href: '/projects/batcomputer/component/?id=data-bus', config: { bits: 32 }, capabilities: ['payload'], mmio: null },
  { id: 'control-bus', name: 'Control bus', type: 'bus', href: '/projects/batcomputer/component/?id=control-bus', config: { ops: ['read', 'write'] }, capabilities: ['operation'], mmio: null },
  { id: 'clock', name: 'Clock', type: 'clock', href: '/projects/batcomputer/component/?id=clock', config: { unit: 'instruction-step' }, capabilities: ['cycle-count'], mmio: null },
  { id: 'bus-controller', name: 'Bus controller', type: 'controller', href: '/projects/batcomputer/component/?id=bus-controller', config: {}, capabilities: ['route-transaction'], mmio: null },
  { id: 'monitor', name: 'BATMONITOR', type: 'display', href: '/projects/batcomputer/monitor/', config: { width: FB_WIDTH, height: FB_HEIGHT }, capabilities: ['present-framebuffer'], mmio: null },
  { id: 'display-controller', name: 'Display controller', type: 'controller', href: '/projects/batcomputer/display/', config: { width: FB_WIDTH, height: FB_HEIGHT }, capabilities: ['scanout'], mmio: null },
  { id: 'keyboard', name: 'Keyboard controller', type: 'input', href: '/projects/batcomputer/component/?id=keyboard', config: { buffer: 64 }, capabilities: ['scan-code', 'irq'], mmio: MMIO.KEYBOARD },
  { id: 'mouse', name: 'Mouse controller', type: 'input', href: '/projects/batcomputer/component/?id=mouse', config: {}, capabilities: ['position', 'buttons', 'irq'], mmio: MMIO.MOUSE },
  { id: 'audio', name: 'Audio controller', type: 'audio', href: '/projects/batcomputer/audio/', config: { queue: 32 }, capabilities: ['tone'], mmio: MMIO.AUDIO },
  { id: 'network', name: 'Network adapter', type: 'network', href: '/projects/batcomputer/network/', config: { isolated: true }, capabilities: ['internal-loopback'], mmio: MMIO.NETWORK },
  { id: 'storage-controller', name: 'Storage controller', type: 'controller', href: '/projects/batcomputer/component/?id=storage-controller', config: { sector: SECTOR_SIZE }, capabilities: ['lba', 'transfer'], mmio: MMIO.STORAGE },
  { id: 'timer', name: 'Timer', type: 'timer', href: '/projects/batcomputer/component/?id=timer', config: { period: 100 }, capabilities: ['tick', 'irq'], mmio: MMIO.TIMER },
  { id: 'power', name: 'Power controller', type: 'power', href: '/projects/batcomputer/component/?id=power', config: { simulated: true }, capabilities: ['watts', 'rails'], mmio: MMIO.POWER },
  { id: 'cooling', name: 'Cooling system', type: 'thermal', href: '/projects/batcomputer/thermal/', config: { threshold: 90, simulated: true }, capabilities: ['temperature', 'throttle', 'cooler'], mmio: MMIO.POWER },
  { id: 'fan', name: 'Fan controller', type: 'thermal', href: '/projects/batcomputer/component/?id=fan', config: { source: 'cooler' }, capabilities: ['follow-cooler-setting'], mmio: MMIO.POWER },
  { id: 'thermal', name: 'Thermal monitoring', type: 'thermal', href: '/projects/batcomputer/thermal/', config: { simulated: true }, capabilities: ['temperature'], mmio: MMIO.POWER },
  { id: 'system', name: 'System control', type: 'system', href: '/projects/batcomputer/component/?id=system', config: {}, capabilities: ['boot-stage', 'interrupt-enable', 'cycle-read'], mmio: MMIO.SYSTEM }
];

export function componentById(id) {
  return COMPONENTS.find((item) => item.id === id) || null;
}

export function connectionsFor(id) {
  return CONNECTIONS.filter((item) => item.from === id || item.to === id);
}

export function manifest() {
  return { components: COMPONENTS, connections: CONNECTIONS };
}

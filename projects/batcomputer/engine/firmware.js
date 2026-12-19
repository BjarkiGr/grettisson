import { assemble } from './assembler.js';
import { KERNEL } from './kernel-src.js';

const KERNEL_BASE = 0x00030000;
const BOOT_BASE = 0x00020000;
const SECTOR = 512;

function biosSource(syscallEntry) {
  return `
.org 0
JMP bios_start
.org 0x100
.word irq0
.word irq1
.word irq2
.word irq3
.word irq4
.word irq5
.org 0x180
.word ${syscallEntry}
.org 0x200
bios_start:
  LI r10, 0x00f0a000
  MOVI r1, 1
  STORE r1, r10, 0
  LI r11, 0x00f04000
  LOAD r2, r11, 4
  MOVI r3, 0
  CMP r2, r3
  JZ bios_fail
  MOVI r1, 0
  STORE r1, r11, 8
  MOVI r1, 1
  STORE r1, r11, 12
  LI r1, 0x00018000
  STORE r1, r11, 16
  MOVI r1, 1
  STORE r1, r11, 20
  LI r12, 0x00f08000
  LI r1, 0x00018000
  STORE r1, r12, 0
  LI r1, 0x00020000
  STORE r1, r12, 4
  LI r1, 512
  STORE r1, r12, 8
  MOVI r1, 1
  STORE r1, r12, 12
wait_dma:
  LOAD r1, r12, 16
  MOVI r2, 1
  CMP r1, r2
  JNZ wait_dma
  LI r1, 0x00020000
  JR r1
bios_fail:
  HALT
irq0:
  PUSH r13
  PUSH r14
  LI r13, 0x00010100
  LOAD r14, r13, 0
  JR r14
irq1:
  PUSH r13
  PUSH r14
  LI r13, 0x00010104
  LOAD r14, r13, 0
  JR r14
irq2:
  PUSH r13
  PUSH r14
  LI r13, 0x00010108
  LOAD r14, r13, 0
  JR r14
irq3:
  PUSH r13
  PUSH r14
  LI r13, 0x0001010c
  LOAD r14, r13, 0
  JR r14
irq4:
  PUSH r13
  PUSH r14
  LI r13, 0x00010110
  LOAD r14, r13, 0
  JR r14
irq5:
  PUSH r13
  PUSH r14
  LI r13, 0x00010114
  LOAD r14, r13, 0
  JR r14
`;
}

function bootSource(kernelSectors) {
  return `
  LI r10, 0x00f0a000
  MOVI r1, 2
  STORE r1, r10, 0
  LI r11, 0x00f04000
  MOVI r1, 1
  STORE r1, r11, 8
  MOVI r1, ${kernelSectors}
  STORE r1, r11, 12
  LI r1, 0x00030000
  STORE r1, r11, 16
  MOVI r1, 1
  STORE r1, r11, 20
  LI r1, 0x00030000
  JR r1
`;
}

export function buildFirmware() {
  const kernel = assemble(KERNEL, KERNEL_BASE);
  if (kernel.bytes.length > 0x8100) throw new Error('kernel overlaps OS mailboxes');
  const kernelSectors = Math.max(1, Math.ceil(kernel.bytes.length / SECTOR));
  const boot = assemble(bootSource(kernelSectors), BOOT_BASE);
  if (boot.bytes.length > SECTOR) throw new Error('bootloader exceeds one sector');
  const syscall = kernel.labels.get('syscall_entry');
  if (!syscall) throw new Error('kernel missing syscall_entry');
  const bios = assemble(biosSource(syscall), 0);
  const bootSector = new Uint8Array(SECTOR);
  bootSector.set(boot.bytes.subarray(0, SECTOR));
  const kernelImage = new Uint8Array(kernelSectors * SECTOR);
  kernelImage.set(kernel.bytes);
  return { bios, boot, kernel, bootSector, kernelImage, kernelSectors, KERNEL_BASE, BOOT_BASE };
}

export { KERNEL_BASE, BOOT_BASE };

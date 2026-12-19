import { assemble } from './assembler.js';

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

const KERNEL = `
kernel_start:
  LI r10, 0x00f0a000
  MOVI r1, 3
  STORE r1, r10, 0
  LA r1, irq_timer
  LI r2, 0x00010100
  STORE r1, r2, 0
  LA r1, irq_key
  STORE r1, r2, 4
  LA r1, irq_mouse
  STORE r1, r2, 8
  LA r1, irq_default
  STORE r1, r2, 12
  STORE r1, r2, 16
  STORE r1, r2, 20
  LI r10, 0x00f0a000
  MOVI r1, 1
  STORE r1, r10, 4
  CALL draw_desktop
  LI r10, 0x00f0a000
  MOVI r1, 4
  STORE r1, r10, 0
main_loop:
  CALL draw_desktop
  LI r1, 0x00038100
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JNZ no_spawn
  MOVI r2, 0
  STORE r2, r1, 0
  CALL launch_user
no_spawn:
  CALL poll_input
  CALL draw_pointer
  CALL present
  JMP main_loop

launch_user:
  LI r1, 0x00040000
  MOVI r2, 0
  PUSH r2
  PUSH r1
  IRET
  RET

poll_input:
  LI r10, 0x00f01000
  LOAD r1, r10, 0
  MOVI r2, 0
  CMP r1, r2
  JZ poll_mouse
  LOAD r3, r10, 4
  LI r4, 0x00038200
  STORE r3, r4, 0
  CALL on_key
poll_mouse:
  LI r10, 0x00f02000
  LOAD r1, r10, 0
  LOAD r2, r10, 4
  LOAD r3, r10, 8
  LI r4, 0x00038210
  STORE r1, r4, 0
  STORE r2, r4, 4
  STORE r3, r4, 8
  MOVI r5, 1
  CMP r3, r5
  JNZ poll_done
  LI r6, 0x00038220
  LOAD r7, r6, 0
  CMP r7, r5
  JZ poll_done
  STORE r5, r6, 0
  CALL on_click
  RET
poll_done:
  MOVI r5, 0
  CMP r3, r5
  JNZ poll_end
  LI r6, 0x00038220
  STORE r5, r6, 0
poll_end:
  RET

on_key:
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JZ key_shell
  MOVI r3, 0
  CMP r2, r3
  JZ key_shell
  RET
key_shell:
  LI r1, 0x00038200
  LOAD r3, r1, 0
  LI r4, 0x00038300
  LOAD r5, r4, 0
  MOVI r6, 8
  CMP r3, r6
  JNZ key_enter
  MOVI r6, 0
  CMP r5, r6
  JZ key_done
  ADDI r5, r5, -1
  STORE r5, r4, 0
  JMP key_done
key_enter:
  MOVI r6, 13
  CMP r3, r6
  JNZ key_char
  CALL run_command
  MOVI r5, 0
  STORE r5, r4, 0
  JMP key_done
key_char:
  MOVI r6, 48
  CMP r5, r6
  JZ key_done
  LI r7, 0x00038310
  ADD r7, r7, r5
  STOREB r3, r7, 0
  ADDI r5, r5, 1
  STORE r5, r4, 0
key_done:
  CALL draw_desktop
  RET

run_command:
  LI r1, 0x00038508
  MOVI r2, 1
  STORE r2, r1, 0
  RET

cmd_help:
  LA r1, msg_help
  LI r2, 0x0003a000
  CALL copy_str
  RET
cmd_list:
  LA r1, msg_ls
  LI r2, 0x0003a000
  CALL copy_str
  RET

copy_str:
  LOADB r3, r1, 0
  STOREB r3, r2, 0
  MOVI r4, 0
  CMP r3, r4
  JZ copy_done
  ADDI r1, r1, 1
  ADDI r2, r2, 1
  JMP copy_str
copy_done:
  RET

on_click:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  MOVI r3, 188
  CMP r2, r3
  JC click_icons
  MOVI r5, 0
  LI r6, 0x00038230
  STORE r5, r6, 0
  CALL draw_desktop
  RET
click_icons:
  MOVI r3, 16
  CMP r2, r3
  JC click_done
  MOVI r3, 36
  CMP r2, r3
  JNC click_done
  MOVI r3, 8
  CMP r1, r3
  JC click_done
  MOVI r3, 36
  CMP r1, r3
  JNC icon1
  MOVI r5, 1
  JMP open_app
icon1:
  MOVI r3, 48
  CMP r1, r3
  JC click_done
  MOVI r3, 76
  CMP r1, r3
  JNC icon2
  MOVI r5, 2
  JMP open_app
icon2:
  MOVI r3, 88
  CMP r1, r3
  JC click_done
  MOVI r3, 116
  CMP r1, r3
  JNC icon3
  MOVI r5, 3
  JMP open_app
icon3:
  MOVI r3, 128
  CMP r1, r3
  JC click_done
  MOVI r3, 156
  CMP r1, r3
  JNC icon4
  MOVI r5, 4
  JMP open_app
icon4:
  MOVI r3, 168
  CMP r1, r3
  JC click_done
  MOVI r3, 196
  CMP r1, r3
  JNC icon5
  MOVI r5, 5
  JMP open_app
icon5:
  MOVI r3, 208
  CMP r1, r3
  JC click_done
  MOVI r3, 236
  CMP r1, r3
  JNC icon6
  MOVI r5, 6
  JMP open_app
icon6:
  MOVI r3, 248
  CMP r1, r3
  JC click_done
  MOVI r3, 276
  CMP r1, r3
  JNC click_done
  MOVI r5, 7
open_app:
  LI r6, 0x00038230
  STORE r5, r6, 0
  CALL draw_desktop
click_done:
  RET

draw_desktop:
  LI r10, 0x00f00000
  MOVI r1, 1
  STORE r1, r10, 0
  MOVI r1, 0
  STORE r1, r10, 4
  STORE r1, r10, 8
  STORE r1, r10, 12
  STORE r1, r10, 16
  LI r1, 0x0016181c
  STORE r1, r10, 20
  MOVI r1, 0
  STORE r1, r10, 24
  MOVI r1, 5
  STORE r1, r10, 0
  MOVI r1, 0
  STORE r1, r10, 4
  MOVI r1, 188
  STORE r1, r10, 8
  MOVI r1, 320
  STORE r1, r10, 12
  MOVI r1, 12
  STORE r1, r10, 16
  LI r1, 0x00ffb020
  STORE r1, r10, 20
  MOVI r1, 0
  STORE r1, r10, 24
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 8
  STORE r1, r10, 4
  MOVI r1, 190
  STORE r1, r10, 8
  LA r1, msg_start
  STORE r1, r10, 24
  CALL draw_icons
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ desk_done
  CALL draw_window
desk_done:
  RET

draw_icons:
  LI r10, 0x00f00000
  MOVI r8, 8
icon_loop:
  MOVI r1, 5
  STORE r1, r10, 0
  STORE r8, r10, 4
  MOVI r1, 16
  STORE r1, r10, 8
  MOVI r1, 28
  STORE r1, r10, 12
  MOVI r1, 20
  STORE r1, r10, 16
  LI r1, 0x00272b31
  STORE r1, r10, 20
  MOVI r1, 0
  STORE r1, r10, 24
  ADDI r8, r8, 40
  MOVI r1, 288
  CMP r8, r1
  JNZ icon_loop
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 10
  STORE r1, r10, 4
  MOVI r1, 22
  STORE r1, r10, 8
  LA r1, msg_icons
  STORE r1, r10, 24
  RET

draw_window:
  LI r10, 0x00f00000
  MOVI r1, 5
  STORE r1, r10, 0
  MOVI r1, 36
  STORE r1, r10, 4
  MOVI r1, 48
  STORE r1, r10, 8
  MOVI r1, 248
  STORE r1, r10, 12
  MOVI r1, 128
  STORE r1, r10, 16
  LI r1, 0x001e2126
  STORE r1, r10, 20
  MOVI r1, 0
  STORE r1, r10, 24
  MOVI r1, 5
  STORE r1, r10, 0
  MOVI r1, 36
  STORE r1, r10, 4
  MOVI r1, 48
  STORE r1, r10, 8
  MOVI r1, 248
  STORE r1, r10, 12
  MOVI r1, 12
  STORE r1, r10, 16
  LI r1, 0x00c98a18
  STORE r1, r10, 20
  MOVI r1, 0
  STORE r1, r10, 24
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 44
  STORE r1, r10, 4
  MOVI r1, 50
  STORE r1, r10, 8
  LA r1, msg_window
  STORE r1, r10, 24
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 44
  STORE r1, r10, 4
  MOVI r1, 68
  STORE r1, r10, 8
  LI r1, 0x00038310
  STORE r1, r10, 24
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 44
  STORE r1, r10, 4
  MOVI r1, 84
  STORE r1, r10, 8
  LI r1, 0x0003a000
  STORE r1, r10, 24
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 2
  CMP r2, r3
  JNZ win_done
  CALL draw_calc
win_done:
  RET

draw_calc:
  LI r10, 0x00f00000
  MOVI r1, 9
  STORE r1, r10, 0
  MOVI r1, 44
  STORE r1, r10, 4
  MOVI r1, 104
  STORE r1, r10, 8
  LA r1, msg_calc
  STORE r1, r10, 24
  RET

draw_pointer:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  LI r10, 0x00f00000
  MOVI r3, 2
  STORE r3, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  MOVI r3, 0
  STORE r3, r10, 12
  STORE r3, r10, 16
  LI r3, 0x00ffffff
  STORE r3, r10, 20
  MOVI r3, 0
  STORE r3, r10, 24
  RET

present:
  LI r10, 0x00f00000
  MOVI r1, 11
  STORE r1, r10, 0
  MOVI r1, 0
  STORE r1, r10, 24
  RET

irq_timer:
  PUSH r1
  PUSH r2
  LI r1, 0x00038400
  LOAD r2, r1, 0
  ADDI r2, r2, 1
  STORE r2, r1, 0
  POP r2
  POP r1
  POP r14
  POP r13
  IRET
irq_key:
  POP r14
  POP r13
  IRET
irq_mouse:
  POP r14
  POP r13
  IRET
irq_default:
  POP r14
  POP r13
  IRET

syscall_entry:
  MOVI r8, 0
  CMP r0, r8
  JNZ sys_write
  MOVI r1, 1
  LI r2, 0x00038104
  STORE r1, r2, 0
  LI r15, 0x00010f000
  JMP main_loop
sys_write:
  MOVI r8, 1
  CMP r0, r8
  JNZ sys_gpu
  LI r2, 0x0003a000
find_end:
  LOADB r8, r2, 0
  MOVI r9, 0
  CMP r8, r9
  JZ copy_here
  ADDI r2, r2, 1
  JMP find_end
copy_here:
  CALL copy_str
  MOVI r8, 10
  STOREB r8, r2, 0
  MOVI r8, 0
  STOREB r8, r2, 1
  LI r2, 0x00038108
  MOVI r3, 1
  STORE r3, r2, 0
  IRET
sys_gpu:
  MOVI r8, 9
  CMP r0, r8
  JNZ sys_key
  LI r10, 0x00f00000
  STORE r1, r10, 0
  STORE r2, r10, 4
  STORE r3, r10, 8
  STORE r4, r10, 12
  STORE r5, r10, 16
  STORE r6, r10, 20
  STORE r7, r10, 24
  IRET
sys_key:
  MOVI r8, 10
  CMP r0, r8
  JNZ sys_mouse
  LI r10, 0x00f01000
  LOAD r1, r10, 4
  MOV r0, r1
  IRET
sys_mouse:
  MOVI r8, 11
  CMP r0, r8
  JNZ sys_audio
  LI r10, 0x00f02000
  LOAD r0, r10, 0
  LOAD r1, r10, 4
  IRET
sys_audio:
  MOVI r8, 12
  CMP r0, r8
  JNZ sys_time
  LI r10, 0x00f05000
  STORE r1, r10, 4
  IRET
sys_time:
  MOVI r8, 13
  CMP r0, r8
  JNZ sys_other
  LI r10, 0x00f03000
  LOAD r0, r10, 0
  IRET
sys_other:
  MOVI r8, 2
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 3
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 4
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 5
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 6
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 7
  CMP r0, r8
  JZ sys_fs
  MOVI r8, 8
  CMP r0, r8
  JZ sys_fs
  IRET
sys_fs:
  LI r2, 0x00038500
  STORE r0, r2, 0
  LI r2, 0x0003850c
  LOAD r0, r2, 0
  IRET

msg_start:
.ascii "START"
msg_icons:
.ascii "T C F E P M S"
msg_window:
.ascii "GOTHAM"
msg_help:
.ascii "HELP LS CD CAT MKDIR WRITE DELETE RUN CLEAR INFO REBOOT SHUTDOWN"
msg_ls:
.ascii "README KERNEL"
msg_calc:
.ascii "CALC 0"
`;

export function buildFirmware() {
  const kernel = assemble(KERNEL, KERNEL_BASE);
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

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
  LI r1, 0x00038200
  LOAD r3, r1, 0
  MOVI r6, 27
  CMP r3, r6
  JNZ key_app
  LI r4, 0x0003824c
  MOVI r5, 0
  STORE r5, r4, 0
  RET
key_app:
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
  LI r7, 0x00038310
  STOREB r5, r7, 0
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
  RET

run_command:
  LI r1, 0x00038508
  MOVI r2, 1
  STORE r2, r1, 0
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
  LI r6, 0x00038240
  STORE r1, r6, 0
  STORE r2, r6, 4
  MOVI r3, 184
  CMP r2, r3
  JNC click_taskbar
  LI r6, 0x0003824c
  LOAD r7, r6, 0
  MOVI r3, 1
  CMP r7, r3
  JZ click_menu
  LI r6, 0x00038230
  LOAD r7, r6, 0
  MOVI r3, 0
  CMP r7, r3
  JZ click_icons
  CALL click_window
  RET
click_taskbar:
  MOVI r3, 52
  CMP r1, r3
  JNC click_task_apps
  LI r6, 0x0003824c
  LOAD r7, r6, 0
  MOVI r3, 1
  CMP r7, r3
  JZ close_menu
  STORE r3, r6, 0
  RET
close_menu:
  MOVI r3, 0
  STORE r3, r6, 0
  RET
click_task_apps:
  MOVI r8, 1
  MOVI r9, 56
task_hit:
  LI r6, 0x00038250
  LOAD r7, r6, 0
  MOVI r5, 1
  SHL r5, r5, r8
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ task_next
  CMP r1, r9
  JC task_next
  MOV r4, r9
  ADDI r4, r4, 28
  CMP r1, r4
  JNC task_next
  LI r6, 0x00038230
  STORE r8, r6, 0
  RET
task_next:
  ADDI r9, r9, 30
  ADDI r8, r8, 1
  MOVI r3, 8
  CMP r8, r3
  JNZ task_hit
  RET
click_menu:
  MOVI r3, 4
  CMP r1, r3
  JC close_menu_only
  MOVI r3, 124
  CMP r1, r3
  JNC close_menu_only
  MOVI r3, 100
  CMP r2, r3
  JC close_menu_only
  MOVI r3, 184
  CMP r2, r3
  JNC close_menu_only
  MOVI r3, 104
  CMP r2, r3
  JC close_menu_only
  SUB r2, r2, r3
  MOVI r4, 12
  DIV r5, r2, r4
  ADDI r5, r5, 1
  MOVI r3, 8
  CMP r5, r3
  JNC close_menu_only
  JMP open_app
close_menu_only:
  LI r6, 0x0003824c
  MOVI r3, 0
  STORE r3, r6, 0
  RET
click_window:
  MOVI r3, 280
  CMP r1, r3
  JC click_window_body
  MOVI r3, 294
  CMP r1, r3
  JNC click_window_body
  MOVI r3, 56
  CMP r2, r3
  JC click_window_body
  MOVI r3, 70
  CMP r2, r3
  JNC click_window_body
  CALL close_focus
  RET
click_window_body:
  MOVI r3, 24
  CMP r1, r3
  JC click_icons
  MOVI r3, 296
  CMP r1, r3
  JNC click_icons
  MOVI r3, 56
  CMP r2, r3
  JC click_icons
  MOVI r3, 180
  CMP r2, r3
  JNC click_icons
  LI r6, 0x00038248
  MOVI r3, 1
  STORE r3, r6, 0
  RET
click_icons:
  MOVI r3, 16
  CMP r2, r3
  JC click_done
  MOVI r3, 54
  CMP r2, r3
  JNC click_done
  MOVI r8, 0
  MOVI r9, 8
icon_hit:
  CMP r1, r9
  JC icon_next
  MOV r4, r9
  ADDI r4, r4, 36
  CMP r1, r4
  JNC icon_next
  ADDI r5, r8, 1
  JMP open_app
icon_next:
  ADDI r8, r8, 1
  ADDI r9, r9, 44
  MOVI r3, 7
  CMP r8, r3
  JNZ icon_hit
click_done:
  RET

open_app:
  LI r6, 0x00038230
  STORE r5, r6, 0
  LI r6, 0x00038250
  LOAD r7, r6, 0
  MOVI r8, 1
  SHL r8, r8, r5
  OR r7, r7, r8
  STORE r7, r6, 0
  LI r6, 0x0003824c
  MOVI r3, 0
  STORE r3, r6, 0
  RET

close_focus:
  LI r6, 0x00038230
  LOAD r5, r6, 0
  MOVI r3, 0
  CMP r5, r3
  JZ close_done
  LI r7, 0x00038250
  LOAD r8, r7, 0
  MOVI r9, 1
  SHL r9, r9, r5
  MOVI r4, 0
  SUB r4, r4, r9
  ADDI r4, r4, -1
  AND r8, r8, r4
  STORE r8, r7, 0
  MOVI r5, 0
  STORE r5, r6, 0
  MOVI r9, 7
refocus:
  MOVI r4, 1
  SHL r4, r4, r9
  AND r4, r4, r8
  MOVI r3, 0
  CMP r4, r3
  JNZ refocus_hit
  ADDI r9, r9, -1
  CMP r9, r3
  JNZ refocus
  RET
refocus_hit:
  STORE r9, r6, 0
close_done:
  RET

draw_desktop:
  MOVI r1, 0
  MOVI r2, 0
  MOVI r3, 0
  MOVI r4, 0
  LI r5, 0x00121418
  CALL gpu_clear
  MOVI r1, 0
  MOVI r2, 0
  MOVI r3, 320
  MOVI r4, 14
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 0
  MOVI r2, 14
  MOVI r3, 320
  MOVI r4, 1
  LI r5, 0x007ad7f0
  CALL gpu_fill
  MOVI r1, 248
  MOVI r2, 62
  MOVI r3, 52
  MOVI r4, 52
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 256
  MOVI r2, 70
  MOVI r3, 36
  MOVI r4, 36
  LI r5, 0x00c98a18
  CALL gpu_rect
  MOVI r1, 264
  MOVI r2, 78
  MOVI r3, 20
  MOVI r4, 20
  LI r5, 0x007ad7f0
  CALL gpu_rect
  MOVI r1, 252
  MOVI r2, 118
  LI r5, 0x00c98a18
  LA r4, msg_wayne
  CALL gpu_text
  CALL draw_icons
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ desk_task
  CALL draw_window
desk_task:
  CALL draw_taskbar
  LI r1, 0x0003824c
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JNZ desk_done
  CALL draw_menu
desk_done:
  RET

draw_icons:
  MOVI r8, 8
  MOVI r9, 1
icon_loop:
  MOV r1, r8
  MOVI r2, 18
  MOVI r3, 36
  MOVI r4, 22
  LI r5, 0x00272b31
  LI r6, 0x00038230
  LOAD r7, r6, 0
  CMP r7, r9
  JNZ icon_fill
  LI r5, 0x00343a44
icon_fill:
  CALL gpu_fill
  MOV r1, r8
  MOVI r2, 18
  MOVI r3, 36
  MOVI r4, 22
  LI r5, 0x00c98a18
  LI r6, 0x00038230
  LOAD r7, r6, 0
  CMP r7, r9
  JNZ icon_border
  LI r5, 0x00ffb020
icon_border:
  CALL gpu_rect
  ADDI r8, r8, 44
  ADDI r9, r9, 1
  MOVI r1, 316
  CMP r8, r1
  JNZ icon_loop
  MOVI r1, 18
  MOVI r2, 24
  LI r5, 0x00ffb020
  LA r4, msg_t
  CALL gpu_text
  MOVI r1, 62
  LA r4, msg_c
  CALL gpu_text
  MOVI r1, 106
  LA r4, msg_f
  CALL gpu_text
  MOVI r1, 150
  LA r4, msg_e
  CALL gpu_text
  MOVI r1, 194
  LA r4, msg_p
  CALL gpu_text
  MOVI r1, 238
  LA r4, msg_m
  CALL gpu_text
  MOVI r1, 282
  LA r4, msg_s
  CALL gpu_text
  MOVI r1, 10
  MOVI r2, 42
  LI r5, 0x00e8eaed
  LA r4, msg_term
  CALL gpu_text
  MOVI r1, 54
  LA r4, msg_calc
  CALL gpu_text
  MOVI r1, 98
  LA r4, msg_file
  CALL gpu_text
  MOVI r1, 142
  LA r4, msg_edit
  CALL gpu_text
  MOVI r1, 186
  LA r4, msg_proc
  CALL gpu_text
  MOVI r1, 230
  LA r4, msg_stat
  CALL gpu_text
  MOVI r1, 278
  LA r4, msg_off
  CALL gpu_text
  RET

draw_window:
  MOVI r1, 24
  MOVI r2, 56
  MOVI r3, 272
  MOVI r4, 122
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 24
  MOVI r2, 56
  MOVI r3, 272
  MOVI r4, 122
  LI r5, 0x00c98a18
  CALL gpu_rect
  MOVI r1, 24
  MOVI r2, 56
  MOVI r3, 272
  MOVI r4, 12
  LI r5, 0x00272b31
  CALL gpu_fill
  MOVI r1, 32
  MOVI r2, 58
  LI r5, 0x00ffb020
  LI r4, 0x0003a100
  CALL gpu_text
  MOVI r1, 280
  MOVI r2, 58
  MOVI r3, 12
  MOVI r4, 10
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 282
  MOVI r2, 59
  LI r5, 0x00121418
  LA r4, msg_x
  CALL gpu_text
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JNZ win_body
  MOVI r1, 32
  MOVI r2, 72
  LI r5, 0x007ad7f0
  LA r4, msg_prompt
  CALL gpu_text
  MOVI r1, 48
  LI r4, 0x00038310
  CALL gpu_text
  MOVI r1, 32
  MOVI r2, 92
  LI r5, 0x00e8eaed
  LI r4, 0x0003a000
  CALL gpu_text
  RET
win_body:
  MOVI r1, 32
  MOVI r2, 72
  LI r5, 0x00e8eaed
  LI r4, 0x0003a000
  CALL gpu_text
  LI r1, 0x00038230
  LOAD r2, r1, 0
  MOVI r3, 2
  CMP r2, r3
  JNZ win_files
  CALL draw_calc
  RET
win_files:
  MOVI r3, 3
  CMP r2, r3
  JNZ win_edit
  MOVI r1, 32
  MOVI r2, 160
  MOVI r3, 40
  MOVI r4, 12
  LI r5, 0x00272b31
  CALL gpu_fill
  MOVI r1, 36
  MOVI r2, 162
  LI r5, 0x00ffb020
  LA r4, msg_up
  CALL gpu_text
  RET
win_edit:
  MOVI r3, 4
  CMP r2, r3
  JNZ win_off
  MOVI r1, 32
  MOVI r2, 158
  MOVI r3, 48
  MOVI r4, 12
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 40
  MOVI r2, 160
  LI r5, 0x00121418
  LA r4, msg_save
  CALL gpu_text
  RET
win_off:
  MOVI r3, 7
  CMP r2, r3
  JNZ win_done
  MOVI r1, 36
  MOVI r2, 118
  MOVI r3, 48
  MOVI r4, 14
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 96
  CALL gpu_fill
  MOVI r1, 48
  MOVI r2, 121
  LI r5, 0x00121418
  LA r4, msg_yes
  CALL gpu_text
  MOVI r1, 112
  LA r4, msg_no
  CALL gpu_text
win_done:
  RET

draw_calc:
  MOVI r8, 0
calc_loop:
  MOV r1, r8
  MOVI r2, 4
  DIV r3, r1, r2
  MOD r4, r1, r2
  MOVI r9, 36
  MOV r1, r4
  MOVI r2, 36
  MUL r1, r1, r2
  ADD r1, r1, r9
  MOVI r9, 96
  MOV r2, r3
  MOVI r4, 18
  MUL r2, r2, r4
  ADD r2, r2, r9
  MOVI r3, 32
  MOVI r4, 16
  LI r5, 0x00272b31
  CALL gpu_fill
  ADDI r8, r8, 1
  MOVI r1, 16
  CMP r8, r1
  JNZ calc_loop
  MOVI r1, 48
  MOVI r2, 100
  LI r5, 0x00ffb020
  LA r4, msg_k7
  CALL gpu_text
  MOVI r1, 84
  LA r4, msg_k8
  CALL gpu_text
  MOVI r1, 120
  LA r4, msg_k9
  CALL gpu_text
  MOVI r1, 156
  LA r4, msg_kdiv
  CALL gpu_text
  MOVI r1, 48
  MOVI r2, 118
  LA r4, msg_k4
  CALL gpu_text
  MOVI r1, 84
  LA r4, msg_k5
  CALL gpu_text
  MOVI r1, 120
  LA r4, msg_k6
  CALL gpu_text
  MOVI r1, 156
  LA r4, msg_kmul
  CALL gpu_text
  MOVI r1, 48
  MOVI r2, 136
  LA r4, msg_k1
  CALL gpu_text
  MOVI r1, 84
  LA r4, msg_k2
  CALL gpu_text
  MOVI r1, 120
  LA r4, msg_k3
  CALL gpu_text
  MOVI r1, 156
  LA r4, msg_ksub
  CALL gpu_text
  MOVI r1, 48
  MOVI r2, 154
  LA r4, msg_kclr
  CALL gpu_text
  MOVI r1, 84
  LA r4, msg_k0
  CALL gpu_text
  MOVI r1, 120
  LA r4, msg_keq
  CALL gpu_text
  MOVI r1, 156
  LA r4, msg_kadd
  CALL gpu_text
  RET

draw_taskbar:
  MOVI r1, 0
  MOVI r2, 184
  MOVI r3, 320
  MOVI r4, 16
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 0
  MOVI r2, 184
  MOVI r3, 320
  MOVI r4, 1
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 4
  MOVI r2, 186
  MOVI r3, 44
  MOVI r4, 12
  LI r5, 0x00ffb020
  CALL gpu_fill
  MOVI r1, 8
  MOVI r2, 188
  LI r5, 0x00121418
  LA r4, msg_start
  CALL gpu_text
  MOVI r8, 1
  MOVI r9, 56
task_draw:
  LI r6, 0x00038250
  LOAD r7, r6, 0
  MOVI r5, 1
  SHL r5, r5, r8
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ task_draw_next
  MOV r1, r9
  MOVI r2, 186
  MOVI r3, 28
  MOVI r4, 12
  LI r5, 0x00272b31
  LI r6, 0x00038230
  LOAD r2, r6, 0
  CMP r2, r8
  JNZ task_btn
  LI r5, 0x00c98a18
task_btn:
  MOVI r2, 186
  CALL gpu_fill
  MOV r1, r9
  ADDI r1, r1, 10
  MOVI r2, 188
  LI r5, 0x00e8eaed
  MOVI r3, 1
  CMP r8, r3
  JNZ td2
  LA r4, msg_t
  JMP td_text
td2:
  MOVI r3, 2
  CMP r8, r3
  JNZ td3
  LA r4, msg_c
  JMP td_text
td3:
  MOVI r3, 3
  CMP r8, r3
  JNZ td4
  LA r4, msg_f
  JMP td_text
td4:
  MOVI r3, 4
  CMP r8, r3
  JNZ td5
  LA r4, msg_e
  JMP td_text
td5:
  MOVI r3, 5
  CMP r8, r3
  JNZ td6
  LA r4, msg_p
  JMP td_text
td6:
  MOVI r3, 6
  CMP r8, r3
  JNZ td7
  LA r4, msg_m
  JMP td_text
td7:
  LA r4, msg_s
td_text:
  CALL gpu_text
task_draw_next:
  ADDI r9, r9, 30
  ADDI r8, r8, 1
  MOVI r3, 8
  CMP r8, r3
  JNZ task_draw
  MOVI r1, 272
  MOVI r2, 188
  LI r5, 0x007ad7f0
  LI r4, 0x0003a140
  CALL gpu_text
  RET

draw_menu:
  MOVI r1, 4
  MOVI r2, 100
  MOVI r3, 120
  MOVI r4, 84
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 4
  MOVI r2, 100
  MOVI r3, 120
  MOVI r4, 84
  LI r5, 0x00ffb020
  CALL gpu_rect
  MOVI r1, 12
  MOVI r2, 104
  LI r5, 0x00e8eaed
  LA r4, msg_m1
  CALL gpu_text
  MOVI r2, 116
  LA r4, msg_m2
  CALL gpu_text
  MOVI r2, 128
  LA r4, msg_m3
  CALL gpu_text
  MOVI r2, 140
  LA r4, msg_m4
  CALL gpu_text
  MOVI r2, 152
  LA r4, msg_m5
  CALL gpu_text
  MOVI r2, 164
  LA r4, msg_m6
  CALL gpu_text
  MOVI r2, 176
  LA r4, msg_m7
  CALL gpu_text
  RET

draw_pointer:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  LI r5, 0x00ffffff
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r2, r2, 1
  CALL gpu_pixel
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  ADDI r1, r1, 1
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r1, r1, 1
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r1, r1, 1
  ADDI r2, r2, 1
  CALL gpu_pixel
  ADDI r1, r1, 1
  ADDI r2, r2, 1
  CALL gpu_pixel
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  ADDI r2, r2, 4
  ADDI r1, r1, 1
  CALL gpu_pixel
  ADDI r1, r1, 1
  CALL gpu_pixel
  ADDI r1, r1, 1
  CALL gpu_pixel
  RET

gpu_clear:
  LI r10, 0x00f00000
  MOVI r6, 1
  STORE r6, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  STORE r3, r10, 12
  STORE r4, r10, 16
  STORE r5, r10, 20
  MOVI r6, 0
  STORE r6, r10, 24
  RET

gpu_fill:
  LI r10, 0x00f00000
  MOVI r6, 5
  STORE r6, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  STORE r3, r10, 12
  STORE r4, r10, 16
  STORE r5, r10, 20
  MOVI r6, 0
  STORE r6, r10, 24
  RET

gpu_rect:
  LI r10, 0x00f00000
  MOVI r6, 4
  STORE r6, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  STORE r3, r10, 12
  STORE r4, r10, 16
  STORE r5, r10, 20
  MOVI r6, 0
  STORE r6, r10, 24
  RET

gpu_text:
  LI r10, 0x00f00000
  MOVI r6, 9
  STORE r6, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  STORE r5, r10, 20
  STORE r4, r10, 24
  RET

gpu_pixel:
  LI r10, 0x00f00000
  MOVI r6, 2
  STORE r6, r10, 0
  STORE r1, r10, 4
  STORE r2, r10, 8
  STORE r5, r10, 20
  MOVI r6, 0
  STORE r6, r10, 24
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
msg_wayne:
.ascii "WAYNE"
msg_t:
.ascii "T"
msg_c:
.ascii "C"
msg_f:
.ascii "F"
msg_e:
.ascii "E"
msg_p:
.ascii "P"
msg_m:
.ascii "M"
msg_s:
.ascii "S"
msg_term:
.ascii "TERM"
msg_calc:
.ascii "CALC"
msg_file:
.ascii "FILE"
msg_edit:
.ascii "EDIT"
msg_proc:
.ascii "PROC"
msg_stat:
.ascii "STAT"
msg_off:
.ascii "OFF"
msg_prompt:
.ascii ">"
msg_x:
.ascii "X"
msg_up:
.ascii "UP"
msg_save:
.ascii "SAVE"
msg_yes:
.ascii "YES"
msg_no:
.ascii "NO"
msg_k7:
.ascii "7"
msg_k8:
.ascii "8"
msg_k9:
.ascii "9"
msg_kdiv:
.ascii "/"
msg_k4:
.ascii "4"
msg_k5:
.ascii "5"
msg_k6:
.ascii "6"
msg_kmul:
.ascii "*"
msg_k1:
.ascii "1"
msg_k2:
.ascii "2"
msg_k3:
.ascii "3"
msg_ksub:
.ascii "-"
msg_kclr:
.ascii "C"
msg_k0:
.ascii "0"
msg_keq:
.ascii "="
msg_kadd:
.ascii "+"
msg_m1:
.ascii "TERMINAL"
msg_m2:
.ascii "CALCULATOR"
msg_m3:
.ascii "FILES"
msg_m4:
.ascii "EDITOR"
msg_m5:
.ascii "PROCESSES"
msg_m6:
.ascii "STATUS"
msg_m7:
.ascii "SHUTDOWN"
`;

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

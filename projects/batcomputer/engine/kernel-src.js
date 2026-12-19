/** GOTHAM OS kernel source. WAYNE-32 assembly that draws and manages the desktop. */

export const KERNEL = `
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
  CALL init_desktop
  CALL draw_desktop
  LI r10, 0x00f0a000
  MOVI r1, 4
  STORE r1, r10, 0
main_loop:
  CALL service_calc
  CALL service_req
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
  CALL drag_window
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

init_desktop:
  MOVI r8, 1
init_win:
  LI r1, 0x00038600
  MOV r2, r8
  ADDI r2, r2, -1
  MOVI r3, 32
  MUL r2, r2, r3
  ADD r1, r1, r2
  MOVI r2, 0
  STORE r2, r1, 0
  STORE r2, r1, 20
  MOVI r2, 36
  STORE r2, r1, 4
  MOVI r2, 34
  STORE r2, r1, 8
  MOVI r2, 248
  STORE r2, r1, 12
  MOVI r2, 140
  STORE r2, r1, 16
  ADDI r8, r8, 1
  MOVI r3, 13
  CMP r8, r3
  JNZ init_win
  RET

service_req:
  LI r1, 0x00038790
  LOAD r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ req_close
  STORE r3, r1, 0
  MOV r5, r2
  CALL open_app
req_close:
  LI r1, 0x00038794
  LOAD r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ req_done
  STORE r3, r1, 0
  MOV r5, r2
  CALL close_app
req_done:
  RET

service_calc:
  LI r1, 0x00038520
  LOAD r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ calc_done
  LI r4, 0x00038524
  LOAD r5, r4, 0
  LOAD r6, r4, 4
  MOVI r3, 1
  CMP r2, r3
  JNZ calc_sub
  ADD r7, r5, r6
  JMP calc_store
calc_sub:
  MOVI r3, 2
  CMP r2, r3
  JNZ calc_mul
  SUB r7, r5, r6
  JMP calc_store
calc_mul:
  MOVI r3, 3
  CMP r2, r3
  JNZ calc_div
  MOVI r3, 1000
  MOD r4, r5, r3
  MOVI r2, 0
  CMP r4, r2
  JNZ calc_mul_right
  MOD r4, r6, r3
  CMP r4, r2
  JNZ calc_mul_right
  DIV r5, r5, r3
  DIV r6, r6, r3
  MUL r7, r5, r6
  MUL r7, r7, r3
  JMP calc_store
calc_mul_right:
  MUL r7, r5, r6
  MOVI r3, 1000
  DIV r7, r7, r3
  JMP calc_store
calc_div:
  MOVI r3, 0
  CMP r6, r3
  JNZ calc_div_ok
  LI r1, 0x00038530
  MOVI r2, 2
  STORE r2, r1, 0
  LI r1, 0x00038520
  MOVI r2, 0
  STORE r2, r1, 0
  RET
calc_div_ok:
  MOVI r3, 1000
  MOD r4, r6, r3
  MOVI r2, 0
  CMP r4, r2
  JNZ calc_div_frac
  DIV r6, r6, r3
  DIV r7, r5, r6
  JMP calc_store
calc_div_frac:
  MUL r5, r5, r3
  DIV r7, r5, r6
calc_store:
  LI r1, 0x0003852c
  STORE r7, r1, 0
  LI r1, 0x00038530
  MOVI r2, 1
  STORE r2, r1, 0
  LI r1, 0x00038520
  MOVI r2, 0
  STORE r2, r1, 0
calc_done:
  RET

poll_input:
  LI r10, 0x00f01000
  LOAD r1, r10, 0
  MOVI r2, 0
  CMP r1, r2
  JZ poll_mouse
  LOAD r3, r10, 4
  LOAD r4, r10, 8
  LI r5, 0x00038200
  STORE r3, r5, 0
  STORE r4, r5, 4
  MOVI r6, 1
  STORE r6, r5, 8
  CALL on_key
poll_mouse:
  LI r10, 0x00f02000
  LOAD r1, r10, 0
  LOAD r2, r10, 4
  LOAD r3, r10, 8
  LOAD r7, r10, 12
  LI r4, 0x00038210
  STORE r1, r4, 0
  STORE r2, r4, 4
  STORE r3, r4, 8
  LI r4, 0x0003821c
  LOAD r5, r4, 0
  ADD r5, r5, r7
  STORE r5, r4, 0
  MOVI r5, 1
  AND r6, r3, r5
  CMP r6, r5
  JNZ poll_right
  LI r6, 0x00038220
  LOAD r7, r6, 0
  CMP r7, r5
  JZ poll_right
  STORE r5, r6, 0
  CALL on_click
poll_right:
  LI r4, 0x00038218
  LOAD r3, r4, 0
  MOVI r5, 2
  AND r6, r3, r5
  CMP r6, r5
  JNZ poll_release
  LI r6, 0x00038224
  LOAD r7, r6, 0
  MOVI r5, 1
  CMP r7, r5
  JZ poll_release
  STORE r5, r6, 0
  CALL on_right
  RET
poll_release:
  LI r4, 0x00038218
  LOAD r3, r4, 0
  MOVI r5, 1
  AND r6, r3, r5
  MOVI r2, 0
  CMP r6, r2
  JNZ poll_rel_r
  LI r6, 0x00038220
  STORE r2, r6, 0
  LI r6, 0x00038228
  STORE r2, r6, 0
poll_rel_r:
  MOVI r5, 2
  AND r6, r3, r5
  CMP r6, r2
  JNZ poll_end
  LI r6, 0x00038224
  STORE r2, r6, 0
poll_end:
  RET

on_key:
  LI r1, 0x00038200
  LOAD r3, r1, 0
  LOAD r4, r1, 4
  MOVI r6, 27
  CMP r3, r6
  JNZ key_done
  LI r5, 0x0003824c
  MOVI r2, 0
  STORE r2, r5, 0
  LI r5, 0x00038254
  STORE r2, r5, 0
key_done:
  RET

on_right:
  LI r1, 0x00038254
  MOVI r2, 1
  STORE r2, r1, 0
  LI r1, 0x0003824c
  MOVI r2, 0
  STORE r2, r1, 0
  RET

on_click:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  LI r6, 0x00038240
  STORE r1, r6, 0
  STORE r2, r6, 4
  LI r6, 0x00038254
  LOAD r7, r6, 0
  MOVI r3, 1
  CMP r7, r3
  JZ click_ctx
  LI r6, 0x0003824c
  LOAD r7, r6, 0
  CMP r7, r3
  JZ click_menu
  MOVI r3, 182
  CMP r2, r3
  JNC click_taskbar
  MOVI r3, 12
  CMP r2, r3
  JC click_status
  CALL click_windows
  MOVI r3, 0
  CMP r9, r3
  JNZ click_done
  CALL click_icons
click_done:
  RET

click_status:
  MOVI r3, 200
  CMP r1, r3
  JC click_done
  MOVI r5, 8
  CALL open_app
  RET

click_ctx:
  LI r6, 0x00038254
  MOVI r3, 0
  STORE r3, r6, 0
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  MOVI r3, 8
  CMP r1, r3
  JC click_done
  MOVI r3, 88
  CMP r1, r3
  JNC click_done
  MOVI r3, 80
  CMP r2, r3
  JC click_done
  MOVI r3, 120
  CMP r2, r3
  JNC click_done
  SUB r2, r2, r3
  ADDI r2, r2, 40
  MOVI r4, 10
  DIV r5, r2, r4
  MOVI r3, 0
  CMP r5, r3
  JNZ ctx2
  MOVI r5, 1
  JMP open_app
ctx2:
  MOVI r3, 1
  CMP r5, r3
  JNZ ctx3
  MOVI r5, 3
  JMP open_app
ctx3:
  MOVI r3, 2
  CMP r5, r3
  JNZ ctx4
  MOVI r5, 7
  JMP open_app
ctx4:
  MOVI r5, 10
  JMP open_app

click_taskbar:
  MOVI r3, 48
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
  MOVI r9, 52
task_hit:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 1
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ task_next
  LI r4, 0x00038210
  LOAD r1, r4, 0
  CMP r1, r9
  JC task_next
  MOV r4, r9
  ADDI r4, r4, 16
  CMP r1, r4
  JNC task_next
  MOV r5, r8
  CALL open_app
  RET
task_next:
  ADDI r9, r9, 18
  ADDI r8, r8, 1
  MOVI r3, 13
  CMP r8, r3
  JNZ task_hit
  MOVI r3, 292
  LI r4, 0x00038210
  LOAD r1, r4, 0
  CMP r1, r3
  JC click_done
  MOVI r5, 12
  CALL open_app
  RET

click_menu:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  MOVI r3, 4
  CMP r1, r3
  JC close_menu_only
  MOVI r3, 108
  CMP r1, r3
  JNC close_menu_only
  MOVI r3, 62
  CMP r2, r3
  JC close_menu_only
  MOVI r3, 182
  CMP r2, r3
  JNC close_menu_only
  MOVI r3, 70
  CMP r2, r3
  JC close_menu_only
  SUB r2, r2, r3
  MOVI r4, 10
  DIV r5, r2, r4
  ADDI r5, r5, 1
  MOVI r3, 10
  CMP r5, r3
  JZ menu_reboot
  MOVI r3, 11
  CMP r5, r3
  JZ menu_power
  MOVI r3, 12
  CMP r5, r3
  JNC close_menu_only
  JMP open_app
menu_reboot:
  LI r1, 0x00038508
  MOVI r2, 1
  STORE r2, r1, 0
  LI r1, 0x00038310
  LA r2, msg_reboot
  CALL copy_str
  JMP close_menu_only
menu_power:
  MOVI r5, 12
  JMP open_app
close_menu_only:
  LI r6, 0x0003824c
  MOVI r3, 0
  STORE r3, r6, 0
  RET

click_windows:
  MOVI r9, 0
  LI r1, 0x00038230
  LOAD r8, r1, 0
  MOVI r3, 0
  CMP r8, r3
  JZ win_scan
  CALL hit_one
  MOVI r3, 0
  CMP r9, r3
  JNZ click_done
win_scan:
  MOVI r8, 12
win_scan_loop:
  LI r1, 0x00038230
  LOAD r2, r1, 0
  CMP r8, r2
  JZ win_scan_next
  CALL hit_one
  MOVI r3, 0
  CMP r9, r3
  JNZ click_done
win_scan_next:
  ADDI r8, r8, -1
  MOVI r3, 0
  CMP r8, r3
  JNZ win_scan_loop
  RET

hit_one:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 1
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ hit_miss
  MOVI r5, 2
  AND r5, r5, r7
  CMP r5, r3
  JNZ hit_miss
  LOAD r4, r1, 4
  LOAD r5, r1, 8
  LOAD r6, r1, 12
  LOAD r7, r1, 16
  LI r2, 0x00038210
  LOAD r1, r2, 0
  LOAD r2, r2, 4
  CMP r1, r4
  JC hit_miss
  MOV r3, r4
  ADD r3, r3, r6
  CMP r1, r3
  JNC hit_miss
  CMP r2, r5
  JC hit_miss
  MOV r3, r5
  ADD r3, r3, r7
  CMP r2, r3
  JNC hit_miss
  MOV r9, r8
  LI r2, 0x000387e0
  STORE r4, r2, 0
  STORE r5, r2, 4
  STORE r6, r2, 8
  STORE r7, r2, 12
  MOV r5, r8
  CALL open_app
  LI r2, 0x000387e0
  LOAD r4, r2, 0
  LOAD r5, r2, 4
  LOAD r6, r2, 8
  LOAD r7, r2, 12
  MOV r3, r5
  ADDI r3, r3, 12
  LI r2, 0x00038210
  LOAD r2, r2, 4
  CMP r2, r3
  JNC hit_body
  LI r2, 0x00038210
  LOAD r1, r2, 0
  MOV r3, r4
  ADD r3, r3, r6
  ADDI r3, r3, -12
  CMP r1, r3
  JNC hit_close
  ADDI r3, r3, -12
  CMP r1, r3
  JNC hit_max
  ADDI r3, r3, -12
  CMP r1, r3
  JNC hit_min
  LI r1, 0x00038228
  STORE r8, r1, 0
  LI r2, 0x00038210
  LOAD r2, r2, 0
  SUB r2, r2, r4
  STORE r2, r1, 4
  LI r2, 0x00038210
  LOAD r2, r2, 4
  SUB r2, r2, r5
  STORE r2, r1, 8
  RET
hit_close:
  MOV r5, r8
  CALL close_app
  RET
hit_max:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 4
  AND r6, r7, r5
  MOVI r3, 0
  CMP r6, r3
  JNZ hit_restore
  OR r7, r7, r5
  STORE r7, r1, 0
  MOVI r2, 0
  STORE r2, r1, 4
  MOVI r2, 12
  STORE r2, r1, 8
  MOVI r2, 320
  STORE r2, r1, 12
  MOVI r2, 170
  STORE r2, r1, 16
  RET
hit_restore:
  MOVI r5, 4
  MOVI r6, 0
  SUB r6, r6, r5
  ADDI r6, r6, -1
  AND r7, r7, r6
  STORE r7, r1, 0
  MOVI r2, 36
  STORE r2, r1, 4
  MOVI r2, 34
  STORE r2, r1, 8
  MOVI r2, 248
  STORE r2, r1, 12
  MOVI r2, 140
  STORE r2, r1, 16
  RET
hit_min:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 2
  OR r7, r7, r5
  STORE r7, r1, 0
  LI r2, 0x00038230
  MOVI r3, 0
  STORE r3, r2, 0
  RET
hit_body:
  LI r6, 0x00038248
  MOVI r3, 1
  STORE r3, r6, 0
  RET
hit_miss:
  RET

click_icons:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  MOVI r8, 0
icon_hit:
  MOV r9, r8
  MOVI r3, 5
  DIV r6, r9, r3
  MOD r7, r9, r3
  MOVI r3, 62
  MUL r7, r7, r3
  ADDI r7, r7, 10
  MOVI r3, 42
  MUL r6, r6, r3
  ADDI r6, r6, 16
  CMP r1, r7
  JC icon_next
  MOV r4, r7
  ADDI r4, r4, 36
  CMP r1, r4
  JNC icon_next
  CMP r2, r6
  JC icon_next
  MOV r4, r6
  ADDI r4, r4, 36
  CMP r2, r4
  JNC icon_next
  MOVI r3, 0
  CMP r8, r3
  JNZ ic2
  MOVI r5, 1
  JMP open_app
ic2:
  MOVI r3, 1
  CMP r8, r3
  JNZ ic3
  MOVI r5, 2
  JMP open_app
ic3:
  MOVI r3, 2
  CMP r8, r3
  JNZ ic4
  MOVI r5, 3
  JMP open_app
ic4:
  MOVI r3, 3
  CMP r8, r3
  JNZ ic5
  MOVI r5, 4
  JMP open_app
ic5:
  MOVI r3, 4
  CMP r8, r3
  JNZ ic6
  MOVI r5, 5
  JMP open_app
ic6:
  MOVI r3, 5
  CMP r8, r3
  JNZ ic7
  MOVI r5, 6
  JMP open_app
ic7:
  MOVI r3, 6
  CMP r8, r3
  JNZ ic8
  MOVI r5, 8
  JMP open_app
ic8:
  MOVI r3, 7
  CMP r8, r3
  JNZ ic9
  MOVI r5, 9
  JMP open_app
ic9:
  MOVI r3, 8
  CMP r8, r3
  JNZ ic10
  MOVI r5, 7
  JMP open_app
ic10:
  MOVI r5, 10
  JMP open_app
icon_next:
  ADDI r8, r8, 1
  MOVI r3, 10
  CMP r8, r3
  JNZ icon_hit
  RET

drag_window:
  LI r1, 0x00038228
  LOAD r8, r1, 0
  MOVI r3, 0
  CMP r8, r3
  JZ drag_done
  CALL win_ptr
  LI r2, 0x00038210
  LOAD r4, r2, 0
  LOAD r5, r2, 4
  LI r2, 0x00038228
  LOAD r6, r2, 4
  LOAD r7, r2, 8
  SUB r4, r4, r6
  SUB r5, r5, r7
  MOVI r3, 0
  CMP r4, r3
  JNC drag_x
  MOVI r4, 0
drag_x:
  MOVI r3, 12
  CMP r5, r3
  JNC drag_y
  MOVI r5, 12
drag_y:
  STORE r4, r1, 4
  STORE r5, r1, 8
drag_done:
  RET

win_ptr:
  LI r1, 0x00038600
  MOV r2, r8
  ADDI r2, r2, -1
  MOVI r3, 32
  MUL r2, r2, r3
  ADD r1, r1, r2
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
  MOV r8, r5
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r6, 2
  MOVI r4, 0
  SUB r4, r4, r6
  ADDI r4, r4, -1
  AND r7, r7, r4
  MOVI r6, 1
  OR r7, r7, r6
  STORE r7, r1, 0
  LI r6, 0x0003824c
  MOVI r3, 0
  STORE r3, r6, 0
  LI r6, 0x00038254
  STORE r3, r6, 0
  RET

close_app:
  MOV r8, r5
  CALL win_ptr
  MOVI r7, 0
  STORE r7, r1, 0
  LI r6, 0x00038250
  LOAD r7, r6, 0
  MOVI r8, 1
  SHL r8, r8, r5
  MOVI r4, 0
  SUB r4, r4, r8
  ADDI r4, r4, -1
  AND r7, r7, r4
  STORE r7, r6, 0
  LI r6, 0x00038230
  LOAD r8, r6, 0
  CMP r8, r5
  JNZ close_done
  MOVI r8, 0
  STORE r8, r6, 0
  MOVI r11, 12
refocus:
  MOV r8, r11
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 1
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JNZ refocus_hit
  ADDI r11, r11, -1
  CMP r11, r3
  JNZ refocus
  RET
refocus_hit:
  LI r6, 0x00038230
  STORE r11, r6, 0
close_done:
  RET

draw_desktop:
  MOVI r1, 0
  MOVI r2, 0
  MOVI r3, 0
  MOVI r4, 0
  LI r5, 0x0016181c
  CALL gpu_clear
  MOVI r8, 0
grid_x:
  MOV r1, r8
  MOVI r2, 12
  MOV r3, r8
  MOVI r4, 181
  LI r5, 0x001e2126
  CALL gpu_line
  ADDI r8, r8, 16
  MOVI r1, 320
  CMP r8, r1
  JC grid_x
  MOVI r8, 12
grid_y:
  MOVI r1, 0
  MOV r2, r8
  MOVI r3, 319
  MOV r4, r8
  LI r5, 0x001e2126
  CALL gpu_line
  ADDI r8, r8, 16
  MOVI r1, 182
  CMP r8, r1
  JC grid_y
  MOVI r1, 0
  MOVI r2, 0
  MOVI r3, 320
  MOVI r4, 12
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 4
  MOVI r2, 2
  LI r5, 0x00ffb020
  LA r4, msg_gotham
  CALL gpu_text
  CALL draw_meters
  CALL draw_icons
  CALL draw_windows
  CALL draw_taskbar
  LI r1, 0x0003824c
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JNZ desk_ctx
  CALL draw_menu
desk_ctx:
  LI r1, 0x00038254
  LOAD r2, r1, 0
  MOVI r3, 1
  CMP r2, r3
  JNZ desk_note
  CALL draw_ctx
desk_note:
  LI r1, 0x0003a240
  LOADB r2, r1, 0
  MOVI r3, 0
  CMP r2, r3
  JZ desk_done
  MOVI r1, 168
  MOVI r2, 168
  MOVI r3, 148
  MOVI r4, 12
  LI r5, 0x00272b31
  CALL gpu_fill
  MOVI r1, 172
  MOVI r2, 170
  LI r5, 0x00ffb020
  LI r4, 0x0003a240
  CALL gpu_text
desk_done:
  RET

draw_meters:
  MOVI r8, 0
  LI r9, 0x000387c0
meter_loop:
  LOAD r6, r9, 0
  MOVI r1, 208
  MOV r2, r8
  MOVI r3, 10
  MUL r2, r2, r3
  ADD r1, r1, r2
  MOVI r2, 3
  MOVI r3, 8
  MOV r4, r6
  LI r5, 0x007ad7f0
  CALL gpu_fill
  ADDI r9, r9, 4
  ADDI r8, r8, 1
  MOVI r3, 5
  CMP r8, r3
  JNZ meter_loop
  RET

draw_icons:
  MOVI r8, 0
icon_loop:
  MOV r9, r8
  MOVI r3, 5
  DIV r6, r9, r3
  MOD r7, r9, r3
  MOVI r3, 62
  MUL r7, r7, r3
  ADDI r7, r7, 10
  MOVI r3, 42
  MUL r6, r6, r3
  ADDI r6, r6, 16
  MOV r1, r7
  MOV r2, r6
  MOVI r3, 28
  MOVI r4, 22
  LI r5, 0x00272b31
  CALL gpu_fill
  MOV r1, r7
  MOV r2, r6
  MOVI r3, 28
  MOVI r4, 22
  LI r5, 0x00c98a18
  CALL gpu_rect
  MOV r1, r7
  ADDI r1, r1, 4
  MOV r2, r6
  ADDI r2, r2, 6
  LI r5, 0x00ffb020
  CALL icon_glyph
  MOV r1, r7
  ADDI r1, r1, -2
  MOV r2, r6
  ADDI r2, r2, 24
  LI r5, 0x00e8eaed
  CALL icon_label
  ADDI r8, r8, 1
  MOVI r3, 10
  CMP r8, r3
  JNZ icon_loop
  RET

icon_glyph:
  MOVI r3, 0
  CMP r8, r3
  JNZ ig2
  LA r4, msg_t
  JMP gpu_text
ig2:
  MOVI r3, 1
  CMP r8, r3
  JNZ ig3
  LA r4, msg_c
  JMP gpu_text
ig3:
  MOVI r3, 2
  CMP r8, r3
  JNZ ig4
  LA r4, msg_f
  JMP gpu_text
ig4:
  MOVI r3, 3
  CMP r8, r3
  JNZ ig5
  LA r4, msg_e
  JMP gpu_text
ig5:
  MOVI r3, 4
  CMP r8, r3
  JNZ ig6
  LA r4, msg_p
  JMP gpu_text
ig6:
  MOVI r3, 5
  CMP r8, r3
  JNZ ig7
  LA r4, msg_m
  JMP gpu_text
ig7:
  MOVI r3, 6
  CMP r8, r3
  JNZ ig8
  LA r4, msg_h
  JMP gpu_text
ig8:
  MOVI r3, 7
  CMP r8, r3
  JNZ ig9
  LA r4, msg_l
  JMP gpu_text
ig9:
  MOVI r3, 8
  CMP r8, r3
  JNZ ig10
  LA r4, msg_s
  JMP gpu_text
ig10:
  LA r4, msg_q
  JMP gpu_text

icon_label:
  MOVI r3, 0
  CMP r8, r3
  JNZ il2
  LA r4, msg_term
  JMP gpu_text
il2:
  MOVI r3, 1
  CMP r8, r3
  JNZ il3
  LA r4, msg_calc
  JMP gpu_text
il3:
  MOVI r3, 2
  CMP r8, r3
  JNZ il4
  LA r4, msg_file
  JMP gpu_text
il4:
  MOVI r3, 3
  CMP r8, r3
  JNZ il5
  LA r4, msg_edit
  JMP gpu_text
il5:
  MOVI r3, 4
  CMP r8, r3
  JNZ il6
  LA r4, msg_proc
  JMP gpu_text
il6:
  MOVI r3, 5
  CMP r8, r3
  JNZ il7
  LA r4, msg_mon
  JMP gpu_text
il7:
  MOVI r3, 6
  CMP r8, r3
  JNZ il8
  LA r4, msg_hard
  JMP gpu_text
il8:
  MOVI r3, 7
  CMP r8, r3
  JNZ il9
  LA r4, msg_labs
  JMP gpu_text
il9:
  MOVI r3, 8
  CMP r8, r3
  JNZ il10
  LA r4, msg_set
  JMP gpu_text
il10:
  LA r4, msg_help
  JMP gpu_text

draw_windows:
  MOVI r8, 1
win_draw:
  LI r1, 0x00038230
  LOAD r2, r1, 0
  CMP r8, r2
  JZ win_draw_next
  CALL draw_one
win_draw_next:
  ADDI r8, r8, 1
  MOVI r3, 13
  CMP r8, r3
  JNZ win_draw
  LI r1, 0x00038230
  LOAD r8, r1, 0
  MOVI r3, 0
  CMP r8, r3
  JZ win_draw_done
  CALL draw_one
win_draw_done:
  RET

draw_one:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 1
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ draw_one_done
  MOVI r5, 2
  AND r5, r5, r7
  CMP r5, r3
  JNZ draw_one_done
  LOAD r4, r1, 4
  LOAD r5, r1, 8
  LOAD r6, r1, 12
  LOAD r7, r1, 16
  LI r2, 0x000387e0
  STORE r4, r2, 0
  STORE r5, r2, 4
  STORE r6, r2, 8
  STORE r7, r2, 12
  STORE r8, r2, 16
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r2, r2, 4
  LI r3, 0x000387e0
  LOAD r3, r3, 8
  LI r4, 0x000387e0
  LOAD r4, r4, 12
  LI r5, 0x001e2126
  CALL gpu_fill
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r2, r2, 4
  LI r3, 0x000387e0
  LOAD r3, r3, 8
  LI r4, 0x000387e0
  LOAD r4, r4, 12
  LI r5, 0x00c98a18
  LI r6, 0x00038230
  LOAD r7, r6, 0
  LI r6, 0x000387e0
  LOAD r8, r6, 16
  CMP r7, r8
  JNZ draw_border
  LI r5, 0x00ffb020
draw_border:
  CALL gpu_rect
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r2, r2, 4
  LI r3, 0x000387e0
  LOAD r3, r3, 8
  MOVI r4, 12
  LI r5, 0x00272b31
  CALL gpu_fill
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  ADDI r1, r1, 4
  LOAD r2, r2, 4
  ADDI r2, r2, 2
  LI r5, 0x00ffb020
  LI r6, 0x000387e0
  LOAD r8, r6, 16
  CALL win_title
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r3, r2, 8
  ADD r1, r1, r3
  ADDI r1, r1, -10
  LOAD r2, r2, 4
  ADDI r2, r2, 2
  LI r5, 0x00e8eaed
  LA r4, msg_x
  CALL gpu_text
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r3, r2, 8
  ADD r1, r1, r3
  ADDI r1, r1, -22
  LOAD r2, r2, 4
  ADDI r2, r2, 2
  LI r5, 0x00e8eaed
  LA r4, msg_max
  CALL gpu_text
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  LOAD r3, r2, 8
  ADD r1, r1, r3
  ADDI r1, r1, -34
  LOAD r2, r2, 4
  ADDI r2, r2, 2
  LI r5, 0x00e8eaed
  LA r4, msg_min
  CALL gpu_text
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  ADDI r1, r1, 4
  LOAD r2, r2, 4
  ADDI r2, r2, 14
  LI r5, 0x00e8eaed
  LI r4, 0x0003b000
  LI r6, 0x000387e0
  LOAD r8, r6, 16
  MOV r6, r8
  ADDI r6, r6, -1
  MOVI r7, 384
  MUL r6, r6, r7
  ADD r4, r4, r6
  CALL gpu_text
  LI r6, 0x000387e0
  LOAD r8, r6, 16
  MOVI r3, 2
  CMP r8, r3
  JNZ draw_one_done
  CALL draw_calc
  LI r6, 0x000387e0
  LOAD r8, r6, 16
draw_one_done:
  RET

win_title:
  MOVI r3, 1
  CMP r8, r3
  JNZ wt2
  LA r4, msg_m1
  JMP gpu_text
wt2:
  MOVI r3, 2
  CMP r8, r3
  JNZ wt3
  LA r4, msg_m2
  JMP gpu_text
wt3:
  MOVI r3, 3
  CMP r8, r3
  JNZ wt4
  LA r4, msg_m3
  JMP gpu_text
wt4:
  MOVI r3, 4
  CMP r8, r3
  JNZ wt5
  LA r4, msg_m4
  JMP gpu_text
wt5:
  MOVI r3, 5
  CMP r8, r3
  JNZ wt6
  LA r4, msg_m5
  JMP gpu_text
wt6:
  MOVI r3, 6
  CMP r8, r3
  JNZ wt7
  LA r4, msg_m6
  JMP gpu_text
wt7:
  MOVI r3, 7
  CMP r8, r3
  JNZ wt8
  LA r4, msg_m8
  JMP gpu_text
wt8:
  MOVI r3, 8
  CMP r8, r3
  JNZ wt9
  LA r4, msg_m9
  JMP gpu_text
wt9:
  MOVI r3, 9
  CMP r8, r3
  JNZ wt10
  LA r4, msg_m10
  JMP gpu_text
wt10:
  MOVI r3, 10
  CMP r8, r3
  JNZ wt11
  LA r4, msg_help
  JMP gpu_text
wt11:
  MOVI r3, 11
  CMP r8, r3
  JNZ wt12
  LA r4, msg_wel
  JMP gpu_text
wt12:
  LA r4, msg_m11
  JMP gpu_text

draw_calc:
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  ADDI r1, r1, 4
  LOAD r2, r2, 4
  ADDI r2, r2, 14
  MOVI r3, 240
  MOVI r4, 24
  LI r5, 0x0016181c
  CALL gpu_fill
  LI r2, 0x000387e0
  LOAD r1, r2, 0
  ADDI r1, r1, 8
  LOAD r2, r2, 4
  ADDI r2, r2, 15
  LI r5, 0x00ffb020
  LI r4, 0x0003b180
  CALL gpu_text
  MOVI r8, 0
calc_loop:
  MOV r1, r8
  MOVI r2, 4
  DIV r3, r1, r2
  MOD r4, r1, r2
  MOVI r5, 36
  MUL r4, r4, r5
  LI r5, 0x000387e0
  LOAD r5, r5, 0
  ADD r1, r5, r4
  ADDI r1, r1, 8
  MOVI r5, 18
  MUL r3, r3, r5
  LI r2, 0x000387e0
  LOAD r2, r2, 4
  ADD r2, r2, r3
  ADDI r2, r2, 40
  LI r9, 0x000387f0
  STORE r1, r9, 0
  STORE r2, r9, 4
  MOVI r3, 32
  MOVI r4, 16
  LI r5, 0x00272b31
  CALL gpu_fill
  LA r5, calc_keys
  ADD r5, r5, r8
  LOADB r6, r5, 0
  LI r4, 0x000387f8
  STOREB r6, r4, 0
  MOVI r6, 0
  STOREB r6, r4, 1
  LI r9, 0x000387f0
  LOAD r1, r9, 0
  ADDI r1, r1, 12
  LOAD r2, r9, 4
  ADDI r2, r2, 4
  LI r5, 0x00e8eaed
  LI r4, 0x000387f8
  CALL gpu_text
  ADDI r8, r8, 1
  MOVI r1, 16
  CMP r8, r1
  JNZ calc_loop
  RET

draw_taskbar:
  MOVI r1, 0
  MOVI r2, 182
  MOVI r3, 320
  MOVI r4, 18
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 0
  MOVI r2, 182
  MOVI r3, 320
  MOVI r4, 1
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 4
  MOVI r2, 185
  MOVI r3, 40
  MOVI r4, 12
  LI r5, 0x00ffb020
  CALL gpu_fill
  MOVI r1, 8
  MOVI r2, 187
  LI r5, 0x0016181c
  LA r4, msg_start
  CALL gpu_text
  MOVI r8, 1
  MOVI r9, 52
task_draw:
  CALL win_ptr
  LOAD r7, r1, 0
  MOVI r5, 1
  AND r5, r5, r7
  MOVI r3, 0
  CMP r5, r3
  JZ task_draw_next
  MOV r1, r9
  MOVI r2, 185
  MOVI r3, 14
  MOVI r4, 12
  LI r5, 0x00272b31
  LI r6, 0x00038230
  LOAD r2, r6, 0
  CMP r2, r8
  JNZ task_btn
  LI r5, 0x00c98a18
task_btn:
  MOVI r2, 185
  CALL gpu_fill
  MOV r1, r9
  ADDI r1, r1, 3
  MOVI r2, 187
  LI r5, 0x00e8eaed
  CALL icon_task
task_draw_next:
  ADDI r9, r9, 18
  ADDI r8, r8, 1
  MOVI r3, 13
  CMP r8, r3
  JNZ task_draw
  MOVI r1, 246
  MOVI r2, 187
  LI r5, 0x007ad7f0
  LI r4, 0x0003a140
  CALL gpu_text
  MOVI r1, 300
  MOVI r2, 185
  MOVI r3, 16
  MOVI r4, 12
  LI r5, 0x00c98a18
  CALL gpu_fill
  MOVI r1, 304
  MOVI r2, 187
  LI r5, 0x0016181c
  LA r4, msg_p
  CALL gpu_text
  RET

icon_task:
  MOV r6, r8
  MOVI r3, 1
  CMP r6, r3
  JNZ it2
  LA r4, msg_t
  JMP gpu_text
it2:
  MOVI r3, 2
  CMP r6, r3
  JNZ it3
  LA r4, msg_c
  JMP gpu_text
it3:
  MOVI r3, 3
  CMP r6, r3
  JNZ it4
  LA r4, msg_f
  JMP gpu_text
it4:
  MOVI r3, 4
  CMP r6, r3
  JNZ it5
  LA r4, msg_e
  JMP gpu_text
it5:
  MOVI r3, 5
  CMP r6, r3
  JNZ it6
  LA r4, msg_p
  JMP gpu_text
it6:
  MOVI r3, 6
  CMP r6, r3
  JNZ it7
  LA r4, msg_m
  JMP gpu_text
it7:
  MOVI r3, 7
  CMP r6, r3
  JNZ it8
  LA r4, msg_s
  JMP gpu_text
it8:
  MOVI r3, 8
  CMP r6, r3
  JNZ it9
  LA r4, msg_h
  JMP gpu_text
it9:
  MOVI r3, 9
  CMP r6, r3
  JNZ it10
  LA r4, msg_l
  JMP gpu_text
it10:
  LA r4, msg_q
  JMP gpu_text

draw_menu:
  MOVI r1, 4
  MOVI r2, 62
  MOVI r3, 104
  MOVI r4, 120
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 4
  MOVI r2, 62
  MOVI r3, 104
  MOVI r4, 120
  LI r5, 0x00ffb020
  CALL gpu_rect
  MOVI r1, 12
  MOVI r2, 70
  LI r5, 0x00e8eaed
  LA r4, msg_m1
  CALL gpu_text
  MOVI r2, 80
  LA r4, msg_m2
  CALL gpu_text
  MOVI r2, 90
  LA r4, msg_m3
  CALL gpu_text
  MOVI r2, 100
  LA r4, msg_m4
  CALL gpu_text
  MOVI r2, 110
  LA r4, msg_m5
  CALL gpu_text
  MOVI r2, 120
  LA r4, msg_m6
  CALL gpu_text
  MOVI r2, 130
  LA r4, msg_m8
  CALL gpu_text
  MOVI r2, 140
  LA r4, msg_m9
  CALL gpu_text
  MOVI r2, 150
  LA r4, msg_m10
  CALL gpu_text
  MOVI r2, 160
  LA r4, msg_reb
  CALL gpu_text
  MOVI r2, 170
  LA r4, msg_m11
  CALL gpu_text
  RET

draw_ctx:
  MOVI r1, 8
  MOVI r2, 80
  MOVI r3, 80
  MOVI r4, 44
  LI r5, 0x001e2126
  CALL gpu_fill
  MOVI r1, 8
  MOVI r2, 80
  MOVI r3, 80
  MOVI r4, 44
  LI r5, 0x00ffb020
  CALL gpu_rect
  MOVI r1, 12
  MOVI r2, 82
  LI r5, 0x00e8eaed
  LA r4, msg_m1
  CALL gpu_text
  MOVI r2, 92
  LA r4, msg_m3
  CALL gpu_text
  MOVI r2, 102
  LA r4, msg_m8
  CALL gpu_text
  MOVI r2, 112
  LA r4, msg_help
  CALL gpu_text
  RET

draw_pointer:
  LI r4, 0x00038210
  LOAD r1, r4, 0
  LOAD r2, r4, 4
  LI r5, 0x0016181c
  CALL gpu_pixel
  ADDI r1, r1, 1
  CALL gpu_pixel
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

gpu_line:
  LI r10, 0x00f00000
  MOVI r6, 3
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
msg_gotham:
.ascii "GOTHAM OS"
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
msg_h:
.ascii "H"
msg_l:
.ascii "L"
msg_s:
.ascii "S"
msg_q:
.ascii "?"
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
msg_mon:
.ascii "MON"
msg_hard:
.ascii "HARD"
msg_labs:
.ascii "LABS"
msg_set:
.ascii "SET"
msg_help:
.ascii "HELP"
msg_x:
.ascii "X"
msg_max:
.ascii "+"
msg_min:
.ascii "-"
msg_wel:
.ascii "WELCOME"
msg_reb:
.ascii "REBOOT"
msg_reboot:
.ascii "REBOOT"
msg_m1:
.ascii "TERMINAL"
msg_m2:
.ascii "CALCULATOR"
calc_keys:
.ascii "789/456*123-C0=+"
msg_m3:
.ascii "FILES"
msg_m4:
.ascii "EDITOR"
msg_m5:
.ascii "PROCESSES"
msg_m6:
.ascii "MONITOR"
msg_m8:
.ascii "SETTINGS"
msg_m9:
.ascii "HARDWARE"
msg_m10:
.ascii "LABS"
msg_m11:
.ascii "SHUTDOWN"
`;

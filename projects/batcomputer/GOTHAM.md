# GOTHAM OS

GOTHAM OS is the operating system of BATCOMPUTER. It is WAYNE-32 machine code assembled into the kernel image. This manual describes the installed kernel.

The same manual is published at `/projects/batcomputer/os/`.

## Boot sequence

POWER ON resets WAYNE-32, loads WAYNE BIOS into ROM, writes the current boot sector and kernel onto BATVAULT, and starts the CPU at address 0 in supervisor mode with the stack at `0x00010F000`.

| Stage | Writer | What happens |
| --- | --- | --- |
| 0 | Reset | Machine is offline or just powered. CPU starts in ROM. |
| 1 | WAYNE BIOS | Writes stage 1, reads BATVAULT sector 0 into `0x00018000`, DMA-copies 512 bytes to `0x00020000`, and jumps to the bootloader. |
| 2 | Bootloader | Writes stage 2, reads the kernel sectors starting at LBA 1 into `0x00030000`, and jumps to the kernel. |
| 3 | Kernel | Writes stage 3, installs interrupt handlers at `0x00010100`, enables interrupts, and draws the desktop. |
| 4 | Kernel | Desktop is ready. The main loop redraws, checks spawn, polls input, draws the pointer, and presents. |

If BATVAULT reports size 0, BIOS halts.

## Kernel memory

| Address | Use |
| --- | --- |
| `0x00010100` | Six kernel IRQ handler addresses. |
| `0x00030000` | Kernel entry. |
| `0x00038100` | Spawn request for the guest at `0x00040000`. |
| `0x00038104` | Guest exit flag. Syscall 0 sets this. |
| `0x00038108` | Console update flag after WRITE. |
| `0x00038200` | Last key code. |
| `0x00038210` | Mouse x, y, and buttons. |
| `0x00038220` | Click latch. |
| `0x00038230` | Open desktop application number. |
| `0x00038300` | Shell command length. |
| `0x00038310` | Shell command buffer, 48 characters. |
| `0x00038400` | Timer tick counter. |
| `0x00038500` | Filesystem or process syscall mailbox. |
| `0x00038508` | Shell service flag. |
| `0x0003850C` | Syscall result word. |
| `0x0003A000` | Console text, up to 240 bytes. |
| `0x00040000` | Guest program image. |

## Protection

WAYNE-32 has supervisor and user modes. BIOS, the bootloader, and the kernel run in supervisor mode. A launched guest runs in user mode.

- User mode cannot read or write addresses below `0x00040000`.
- User mode cannot access MMIO at `0x00F00000` or above.
- ROM below `0x00010000` is read-only in every mode.
- `SYSCALL` enters the kernel through the BIOS word at `0x00000180`.

## Interrupts

| Vector | Source | Kernel handler |
| --- | --- | --- |
| 0 | Timer | `irq_timer` increments `0x00038400`. |
| 1 | Keyboard | `irq_key` returns. The main loop polls the keyboard. |
| 2 | Mouse | `irq_mouse` returns. The main loop polls the mouse. |
| 3 | Storage | `irq_default`. |
| 4 | GPU present | `irq_default`. |
| 5 | Other devices | `irq_default`. |

BIOS stubs save `r13` and `r14` before jumping to the kernel handler. Handlers restore those registers and execute `IRET`. The timer starts after stage 3 with a period of 100 machine steps.

## System calls

The guest places the call number in `r0` and arguments in `r1` onward, then executes `SYSCALL`.

| Number | Name | Installed behaviour |
| --- | --- | --- |
| 0 | EXIT | Sets the exit flag and returns to the desktop loop. |
| 1 | WRITE | Appends the NUL-terminated string at `r1` to the console and adds a newline. |
| 2 | READ | Returns the next keyboard code through the OS service mailbox. |
| 3 | OPEN | Opens the path stored at `0x00038510` and returns a handle. |
| 4 | CLOSE | Closes the handle in `r1`. |
| 5 | FREAD | Reads bytes from the handle in `r1` into `r2` for `r3` bytes. |
| 6 | FWRITE | Writes `r3` bytes from `r2` to the path at `0x00038510`. |
| 7 | ALLOC | Returns a guest heap address. |
| 8 | SPAWN | Loads a guest image and records a process. |
| 9 | GPU | Writes `r1` through `r7` to BAT-VISION and submits the command. |
| 10 | KEY | Returns the next keyboard code in `r0`, or 0. |
| 11 | MOUSE | Returns x in `r0` and y in `r1`. |
| 12 | AUDIO | Writes the frequency in `r1` to the audio device. |
| 13 | TIME | Returns timer ticks in `r0`. |
| 14 | SLEEP | The kernel returns. BATScript `sleep` waits until the timer tick changes. |
| 15 | YIELD | Returns to the caller. |

## Desktop and shell

The desktop is 320×200. The kernel draws a graphite grid wallpaper, labelled application icons, a taskbar with START, running apps, clock, and power, application windows, menus, notifications, and a pointer. Every desktop pixel is a BAT-VISION command issued by the kernel. The taskbar clock is real elapsed time since POWER ON.

The kernel owns window hit-testing, focus, move, minimise, maximise, and close. Application content is prepared by host-assisted services in `engine/gotham.js` after the kernel writes mailboxes. Those services write text buffers that the kernel then draws. Calculator arithmetic is requested through `0x00038520` and executed by WAYNE-32.

| Command | Behaviour |
| --- | --- |
| HELP, INFO, VERSION | Lists commands, prints system information, or prints the site version. |
| LS, PWD, CD | Lists, prints, or changes the current directory. |
| CAT, MKDIR, TOUCH, WRITE | Reads or creates BATVAULT entries. Quoted WRITE strings keep spaces. |
| DELETE, RENAME, COPY, MOVE | Changes BATVAULT entries. Directories must be empty before DELETE. |
| RUN, PS, KILL | Starts, lists, or stops guest processes. |
| MEM, CPU, DISK, GPU | Prints live machine information. |
| CLEAR, REBOOT, SHUTDOWN | Clears the console, restarts firmware, or powers the machine off. |

Desktop icons open Terminal, Calculator, BATVAULT Explorer, WAYNE Editor, Process Manager, System Monitor, Hardware Explorer, WAYNE LABS, Settings, and Help. BATVAULT starts with files `README` and `KERNEL`. WAYNE Editor loads `NOTE` when that file exists. Settings arrows select a row, Enter changes that row, and S saves `GOTHAM.CFG`. File data occupies a full sector span, and boot relocates any file that would overlap a rewritten `KERNEL` image.

## Graphics path

The kernel stores a command opcode and arguments into BAT-VISION. Writing the word at offset 24 submits the command.

| Opcode | Command |
| --- | --- |
| 1 | CLEAR |
| 2 | PIXEL |
| 3 | LINE |
| 4 | RECT |
| 5 | FILLED_RECT |
| 6 | TRIANGLE |
| 7 | FILLED_TRIANGLE |
| 9 | TEXT, with a RAM pointer |
| 10 | GLYPH |
| 11 | PRESENT |

PRESENT copies the back buffer to the front buffer, raises GPU IRQ 4, and advances the frame counter.

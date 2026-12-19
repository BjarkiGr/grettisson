# Proof that BATCOMPUTER runs on its components

This note records why the running BATCOMPUTER is a virtual machine made of named components, and why the webpage is not drawing a fake desktop over the top.

The host is a browser. The machine itself is the engine in `projects/batcomputer/engine/`. POWER ON creates that machine, loads firmware into its ROM and disk, and lets WAYNE-32 execute. The monitor only copies the GPU framebuffer.

## What “runs on the components” means here

BATCOMPUTER is an educational virtual computer. The components are software models of hardware:

| Component | Role in the running machine |
| --- | --- |
| WAYNE-32 | Fetches and executes instructions |
| WAYNE BIOS ROM | Holds the first boot program |
| RAM | Holds the bootloader, kernel, mailboxes, and guest programs |
| BATVAULT | Holds the boot sector, kernel image, and files |
| DMA | Copies disk sectors into RAM during boot |
| BATBOARD | Routes every CPU memory and MMIO access |
| BAT-VISION | Turns GPU commands into a 320×200 framebuffer |
| BAT-VRAM / framebuffer | Stores the pixels the monitor later shows |
| Keyboard and mouse | Deliver key codes and pointer state to the kernel |
| System control | Records boot stage written by firmware |
| Timer, IRQ, power | Tick, interrupt, and simulated thermal state |

The webpage, the inspector, and the diagnostics panel sit outside that machine. They can start it, stop it, and display what it produced. They do not paint the GOTHAM desktop.

## Claim

After POWER ON, the picture on the monitor is the BAT-VISION front buffer. Those pixels are produced because WAYNE-32 executed BIOS, the bootloader, and the GOTHAM kernel, and the kernel wrote GPU commands through BATBOARD. Clicks and keys enter the keyboard and mouse devices. The kernel reads those devices. Guest BATScript is compiled to WAYNE-32 bytes and executed from RAM.

The page does not contain HTML icons, an HTML START bar, or an HTML window manager for the computer screen.

## How the boot actually runs

`Machine.powerOn()` resets the devices, installs firmware, and starts WAYNE-32 at address 0 in supervisor mode.

BIOS is assembled WAYNE-32 code in ROM. It writes boot stage 1 to system control at `0x00f0a000`, reads BATVAULT, asks DMA to copy the boot sector to `0x00020000`, and jumps there. The bootloader writes stage 2, loads the kernel to `0x00030000`, and jumps to the kernel. The kernel writes stage 3, installs interrupt handlers, draws the desktop, writes stage 4, and enters its main loop.

That loop is kernel code:

1. `draw_desktop`
2. check the spawn mailbox
3. `poll_input` from the keyboard and mouse MMIO windows
4. `draw_pointer`
5. `present`

`present` stores GPU opcode 11 and writes the submit register at GPU offset 24. BAT-VISION then copies the back buffer to the front buffer and advances the frame counter.

`Machine.runUntilDesktop()` only steps the CPU until system stage is 4 and the GPU frame counter has moved. It does not draw a desktop of its own.

## How pixels reach the monitor

The kernel GPU helpers write BAT-VISION registers at `0x00f00000`:

- `gpu_clear`, `gpu_fill`, `gpu_rect`, `gpu_text`, and `gpu_pixel` store opcode and arguments
- writing offset 24 submits the command
- BAT-VISION executes CLEAR, RECT, FILLED_RECT, TEXT, PIXEL, and PRESENT against its own buffers

The hub monitor in `projects/batcomputer/index.html` is a single `<canvas id="monitor">`. `bindMonitor()` in `js/runtime.js` maps pointer and key events into the machine, then `present.js` uploads `client.frame` with WebGPU, WebGL, or Canvas2D. That presenter comment is explicit: virtual GPU output stays independent of the presentation layer.

If the kernel never issued PRESENT, the canvas would have no desktop to show. The earlier blank-desktop failure was exactly that class of bug: the machine had booted, but TEXT commands used colour 0, so glyphs were black. The repair changed GPU colour handling and the kernel drawing code. It did not add HTML icons.

## How input reaches the kernel

A click on the canvas is converted to a 320×200 coordinate and sent to the mouse device. A key press is sent to the keyboard device. The kernel polls those MMIO registers, stores the values in RAM, and hit-tests icons and windows in assembly. Opening Terminal is a kernel decision written to the application mailbox at `0x00038230`. The page does not decide which app is open.

## How guest programs run

BATScript is compiled to WAYNE-32 bytes. `eval` is not used. The machine writes those bytes to RAM at `0x00040000` and sets the spawn mailbox. The kernel launches the guest in user mode. The guest prints by syscall into the kernel console buffer. The kernel then draws that console text with GPU TEXT commands.

## Live measurement, 19 December 2026

The machine was booted in Node with no browser page, no canvas, and no HTML.

Offline, before POWER ON:

- powered: false
- stage: 0
- GPU frame: 0
- front buffer: 256000 bytes, which is 320×200×4

After `powerOn()` and `runUntilDesktop()`:

- boot steps: 2559
- stage: 4
- fault: none
- GPU frame: 1
- last GPU command: PRESENT, opcode 11
- PC: `0x30fe8`, inside the kernel at `0x00030000`
- retired instructions: 2559
- cycles: 6369
- BATBOARD transactions: 10466
- framebuffer hash: `cf2c2e54`

During that run and the following input test, BATBOARD recorded accesses to ROM, RAM, BATVAULT, DMA, system control, GPU, keyboard, and mouse. Recent transactions after boot were CPU reads from kernel RAM, including the desktop open-mask at `0x00038250`.

Pixel samples from the GPU front buffer:

- START at (6, 190): `#ffb020`
- icon letter at (20, 24): `#ffb020`
- wallpaper at (160, 100): `#121418`

A mouse click at (20, 28), the Terminal icon, set the application mailbox to 1. The mouse device reported x 20, y 28.

The shell command `WRITE PROOF HELLO DISK` stored `HELLO DISK` on BATVAULT. A compiled guest printed `PROOF GUEST` into the kernel console.

After power-off, the machine was unpowered, the GPU frame counter returned to 0, and `PROOF` was still on disk.

The same boot path is checked by:

```
node test/batcomputer-engine.mjs
node test/batcomputer-functional.mjs
```

Those tests passed in this session. They boot the machine, sample the START pixel, click desktop icons, run shell commands against BATVAULT, and execute a guest program.

## What the webpage is allowed to do

The site chrome is HTML: the BATBOARD drawing, the inspector, POWER ON, SHUTDOWN, and the diagnostics panel. Those controls send worker commands such as `POWER_ON`, `POWER_OFF`, `KEY`, and `POINTER`. The worker owns the machine. The page receives framebuffer bytes and state summaries.

The diagnostics panel reports stage, GPU status, framebuffer hash, last present, mouse coordinates, and keyboard focus from that machine state. It does not invent a desktop.

## The OS service boundary

GOTHAM is not a complete operating system written only as guest instructions. The kernel is assembled WAYNE-32 and owns boot, the desktop loop, input polling, hit-testing, window drawing, and GPU present. Some OS services run inside the machine after each instruction, in `engine/gotham.js`.

The kernel requests those services by writing RAM mailboxes:

- `0x00038508` asks for a shell command
- `0x00038500` asks for a filesystem syscall
- application keys and clicks are recorded in RAM for the open app

`serviceOs()` reads those mailboxes, updates BATVAULT or application state, and writes result text back into RAM. The kernel then draws that RAM text with GPU commands. Calculator arithmetic, file-manager listing, editor save, and shell commands such as `LS` and `WRITE` currently use this mailbox path.

That service layer is part of the virtual machine. It is not a second HTML desktop, and it does not draw the monitor. It is also not a claim that every GOTHAM feature is guest machine code. The visible screen still comes from the kernel and BAT-VISION.

## What would count as faking, and why this is not that

A fake would be an HTML desktop, CSS icons, or JavaScript that paints START and windows onto the page while the GPU buffer stayed empty. The monitor element is a canvas. The icon letters and amber START are sampled from the GPU front buffer. BATMONITOR shows the same framebuffer. If the machine is shut down, the GPU buffers clear and the canvas goes black.

The CPU museum under `/projects/batcomputer/cpu/` is a separate teaching exhibit. It is not the running WAYNE-32 machine.

## How to check this on the live site

1. Open `/projects/batcomputer/` and confirm the version badge.
2. Leave the machine off. The monitor stays blank and the board reads offline.
3. Press POWER ON. The canvas shows the GOTHAM desktop only after the machine reaches stage 4 and presents a frame.
4. Open Display diagnostics. Stage, GPU, framebuffer hash, and last present should match a live machine.
5. Open BATMONITOR. It shows the same 320×200 framebuffer.
6. Click Terminal on the canvas. The kernel opens the terminal window in that framebuffer.
7. Press SHUTDOWN. The machine powers off and the canvas clears.

If the desktop were an HTML overlay, the canvas could stay empty while the page still showed icons. That is not how this machine is built.

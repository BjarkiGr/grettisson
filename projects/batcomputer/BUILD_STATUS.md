# BATCOMPUTER build status

This note records the functional-completion and visual-hardware phase. The Web Worker architecture remains the simulation foundation.

## Site version

The public BATCOMPUTER pages show **v1.6.3**. The source of that number is `projects/batcomputer/js/version.js`. Bump `VERSION` there when shipping the next visible release. The release record is `/projects/batcomputer/history/`.

## GOTHAM OS desktop overhaul

GOTHAM OS now boots to a 320×200 Wayne desktop drawn entirely by the kernel through BAT-VISION: grid wallpaper, labelled icons, a taskbar, START menu, context menu, movable windows, and a pointer. Host-assisted services in `engine/gotham.js` still run filesystem, shell, and application content through kernel mailboxes. Calculator arithmetic is requested by those services and executed by WAYNE-32 ADD, SUB, MUL, and DIV.

Applications: Terminal, Calculator, BATVAULT Explorer, WAYNE Editor, Process Manager, System Monitor, Settings, Hardware Explorer, WAYNE LABS, and Help. First boot shows a welcome window. Settings and files persist on BATVAULT.

Automated checks:

```
node test/batcomputer-engine.mjs
node test/batcomputer-functional.mjs
node test/batcomputer-smoke.mjs
node test/batcomputer-visuals.mjs
node test/batcomputer-desktop.mjs
```

Those checks passed in this session, including the v1.6.2 desktop checks for editor load, settings row selection, factory BATVAULT format, and continued presents after a long run. Browser acceptance on the local hub covered POWER ON, welcome skip, Terminal `WRITE NOTE RESETME`, editor load of that NOTE, HARD RESET clearing BATVAULT back to `README` and `KERNEL`, BATMONITOR showing the live desktop, session restore after leaving the hub, continued presents after restore, SHUTDOWN, and a reload that stayed off. Two defects found in that pass were repaired: lowercase `p` no longer opens Help, and BATVAULT now reserves every sector of a multi-sector file so a rewritten `KERNEL` image cannot overwrite saved documents or `GOTHAM.CFG`. Files created before that storage repair may have unreadable contents and need to be written again.

v1.6.1 repairs the desktop UI: calculator keys are labelled, calculator multiply and divide no longer overflow milles arithmetic, a held mouse button no longer fires a second click, the monitor keeps every dirty framebuffer region until paint, and the taskbar clock shows real time since POWER ON. Remaining limits: the desktop stays 320×200, window resize is maximise/restore rather than free drag-resize, Hardware Explorer draws a live component list and opens the existing laboratory pages, and some OS services remain host-assisted through kernel mailboxes.

v1.6.3 adds the version history page and a GOTHAM `VERSION` command. The history starts with the CPU museum request and follows the later BATCOMPUTER requests through the current release.

v1.6.2 addresses a long-run freeze and a few OS defects. Host-assisted application buffers are no longer rebuilt on every instruction. Pages persist the BATVAULT disk image instead of cloning a full 10 MB machine snapshot every two seconds. If the shared worker is gone, a page load reboots from that disk when the last session was left on. It does not restore a frozen CPU snapshot. HARD RESET clears the IndexedDB `batcomputer` store, recreates the worker machine, formats BATVAULT, and boots a fresh desktop. WAYNE Editor loads `NOTE` when that file exists. Settings arrows select a row and Enter changes that row. File Manager no longer treats S and W as selection keys. Editor undo and shell history are capped.

## Component visuals

Every installed component now has its own die-style drawing. The drawing uses that component's live inspect data: WAYNE-32 registers, BAT-VISION command slots, RAM bytes, BATVAULT directory entries, IRQ vectors, and a sample of the presented framebuffer. Shared placeholder pictures are no longer reused across GPU, VRAM, framebuffer, monitor, power, cooling, and the buses.

## Shutdown control

BATBOARD, BATMONITOR, GOTHAM OS, BATDEBUG, WAYNE LABS, and the performance dashboard now have a SHUTDOWN button beside POWER ON. The button sends `POWER_OFF` to the shared worker, stops WAYNE-32, and saves the BATVAULT disk image. BATVAULT files stay on disk. HARD RESET on those pages clears IndexedDB and boots a factory machine.

## Desktop display failure

### Cause

The machine did boot to stage 4 and BAT-VISION did present frames. The desktop looked blank for two kernel/GPU reasons:

1. `draw_desktop`, `draw_icons`, and `draw_window` issued TEXT commands without writing the GPU colour register at offset 20. After each submit the command slot was cleared, so colour stayed 0. BAT-VISION then painted every glyph black. Icon letters and START became black marks on dark grey or amber, and the rest of the 320×200 frame was a flat clear.
2. Stage 4 only drew that sparse test screen: seven grey rectangles, a one-pixel pointer, and a generic GOTHAM window. Reaching stage 4 did not mean the desktop application layer was complete.

The icons, START bar, and pointer were GPU output on the monitor canvas. They were not HTML overlays.

### Framebuffer immediately after the failed boot

- Dimensions: 320×200, 256000 bytes.
- Non-background pixels against `#16181C`: 7798.
- Colour distribution: `#16181C` 56202, `#272B31` 3789, `#FFB020` 3722, `#000000` 286, `#FFFFFF` 1.
- Last command: PRESENT.
- Last presentation: front and back buffers matched.
- Frame number after boot wait: 1, then the kernel continued presenting.
- GPU queue: empty after each submit, because BAT-VISION processes one command immediately.
- Display controller: presenting the front buffer.
- Framebuffer hash: `238b3f3f6f6ae0c2`.

### Repair

- BAT-VISION now treats an unset TEXT colour as visible, and the kernel writes colour for every TEXT command.
- The kernel draws a graphite wallpaper, labelled icons, windows, START menu, taskbar, clock, and pointer through GPU commands.
- Terminal, calculator, file manager, editor, process list, machine status, and shutdown open real guest windows.
- An expandable display diagnostic panel reports boot stage, GPU, framebuffer, display controller, last frame, renderer, mouse, focus, and worker connection.

### Verification

```
node test/batcomputer-engine.mjs
node test/batcomputer-functional.mjs
node test/batcomputer-smoke.mjs
```

Browser acceptance on the local hub: POWER ON, full desktop, mouse move, Terminal HELP, calculator 7+8=15, BATVAULT listing, editor save to NOTE, machine status, window close and taskbar switch. BATMONITOR showed the same BAT-VISION framebuffer.

## Investigation

### 1. NORMAL batch size and reported instructions per second

NORMAL uses a batch of 4,000 instructions and a 12 ms slice. The batch is a per-slice cap, not a clock. The worker runs instructions until it hits 4,000 instructions or 12 ms, then publishes UI state at most 30 times per second.

A measured browser rate near 500,000 instructions per second matches about 4,000 instructions in an 8 ms slice, repeated as fast as the worker timer allows. It does not mean the virtual CPU is clocked at 4,000 Hz.

### 2. Worker crash recovery

A SharedWorker named `batcomputer` now owns the machine. Page navigation attaches to that worker instead of creating a new dedicated worker.

If the worker itself crashes, the client reconnects and restores the last IndexedDB snapshot when one exists. A crash with no snapshot still starts from a cold machine.

### 3. Snapshot completeness

Snapshots now include CPU registers and debug sets, RAM, ROM, disk, GPU buffers, VRAM, GPU queue, IRQ, DMA, timer, keyboard, mouse, audio, network, power, memory-controller counters, storage controller state, OS process state, and bus counters.

BATBOARD transaction history is counted, not fully replayed. Pending bus work is synchronous in this model, so there is no separate outstanding CPU transaction queue beyond DMA jobs and the GPU command queue.

### 4. UI frame rate against the 30 Hz target

The worker publishes at most once every `1000 / 30` ms. The page presents only when a new frame serial arrives. Slice timing, `setTimeout(0)` scheduling, and the 500 ms FPS window produced the earlier 25–26 FPS reading. Publish timing now uses `performance.now()`. The dashboard still reports presented UI frames, not the virtual GPU frame counter.

### 5. Reduced motion and simulation speed

`prefers-reduced-motion` no longer switches the machine to the EDUCATIONAL preset. Reduced motion only disables decorative CSS transitions. Simulation speed stays on the selected preset.

## Power across pages

Opening another BATCOMPUTER page attaches to the shared machine. Hidden tabs no longer pause the CPU. POWER ON resumes a machine that is already running. Laboratory links from BATBOARD can open as popup windows so the motherboard page stays visible.

Same-tab navigation can drop the SharedWorker when the previous page unloads. The page therefore saves a version 2 snapshot every two seconds and restores that snapshot when a new page attaches to a cold worker.

## Completed in this phase

- SharedWorker attach and snapshot restore.
- Full machine snapshots for the implemented devices.
- GOTHAM shell commands, filesystem syscalls, calculator, file manager, editor, process list, and guest RUN.
- BATScript bare parameter names, source-to-instruction mapping, studio highlighting, pause, and step.
- BATDEBUG breakpoints, watchpoints, memory inspection, transaction filters, and trace export.
- Engine manifest as the visualisation source of truth.
- Live architecture, connection, status, and inspector views for laboratories.
- BATBOARD signal filters and activity highlighting from real transactions.
- Automated checks in `test/batcomputer-functional.mjs`.

## Outstanding limitations

- WAYNE-32 remains a single architectural core with 16 registers. The museum 16-core exhibit is a separate teaching model.
- BAT-VISION remains a command-driven 2D processor. Shader cores are not part of the virtual GPU.
- Power, temperature, and cooler values remain simulated. The fan view follows `PowerThermal.cooler`.
- Address, data, and control buses are transaction fields on BATBOARD, not independent wire models.
- The memory controller still records latency and completion counts. CPU accesses continue to go through BATBOARD directly.
- Physical mobile devices and additional desktop browsers were not available in this session. Desktop Chrome was used for browser checks.
- Kernel filesystem services run in the machine after the kernel writes a mailbox. They are part of the installed OS path, not a second hardware engine.
- Sprint 6 physical-device validation remains open.

## How to verify

```
node test/batcomputer-engine.mjs
node test/batcomputer-functional.mjs
node test/batcomputer-smoke.mjs
```

Open `/projects/batcomputer/`, POWER ON, then open a laboratory. The machine should stay on. SHUTDOWN powers it off.

The short visitor instructions are in `GUIDE.md` and `/projects/batcomputer/guide/`. Every installed component drawing is listed at `/projects/batcomputer/components/`.

# BATCOMPUTER performance architecture

Measured on the local Node host and in desktop Chrome against `http://127.0.0.1:8811`. Browser UI timing is also reported live on `/projects/batcomputer/performance/`.

Virtual telemetry and host timing are separate. Instructions per second count WAYNE-32 work. Worker milliseconds count actual host time spent running that work.

## Performance audit

The first profile of the original main-thread engine found:

| Workload | Baseline |
| --- | --- |
| Arithmetic throughput | 4.56 million instructions/s |
| Memory read/write | 3.47 million instructions/s, 4.63 million transactions/s |
| BATBOARD transactions | 10.45 million/s |
| Matrix multiplication | 1.14 million instructions/s |
| Framebuffer clear | 19.42 ms, with 64,000 per-pixel log entries |
| GOTHAM OS run | 295 thousand instructions/s |
| Guest BATScript process | 31.6 thousand instructions/s |
| Save snapshot | 231 ms, then 20.2 MB of JSON |

Recorded baseline: `perf-baseline.json` at `2026-12-19T17:50:17.176Z`.

## Identified bottlenecks

- Per-instruction trace formatting ran even when the debugger was closed.
- BATBOARD history used an unbounded array and `Array.shift()`.
- BAT-VISION logged every pixel and cleared the screen through `setPixel`.
- Snapshots serialised RAM and disk as JSON number arrays.
- The browser loop executed the machine on the UI thread and refreshed views from that same loop.

## Changes implemented

- The simulation worker owns WAYNE-32, RAM, BATBOARD, devices, storage, GOTHAM OS, BAT-VISION, BATScript, interrupts, and DMA.
- The UI sends commands and receives batched events. It does not mutate machine internals.
- Continuous execution uses presets: EDUCATIONAL, NORMAL, FAST, MAXIMUM.
- Trace and pixel logs stay off unless debugging or inspection asks for them.
- Bus history is a bounded ring of 4,000 transactions. Export is available on request.
- BAT-VISION tracks a dirty rectangle. The monitor presents through WebGPU, then WebGL, then Canvas2D.
- Snapshots copy typed arrays instead of JSON number arrays.
- Hidden tabs pause the worker. Reduced-motion visitors start on the EDUCATIONAL preset.
- A failed worker restarts up to three times.

## Worker architecture

`engine/worker.js` owns the authoritative `Machine`. `js/client.js` is the only UI entry point.

Commands: `POWER_ON`, `POWER_OFF`, `RUN`, `PAUSE`, `RESUME`, `STEP`, `RESET`, `SAVE_STATE`, `LOAD_STATE`, `INSPECT_COMPONENT`, `INSPECT_MEMORY`, `SET_CONFIGURATION`. Keyboard, pointer, spawn, compile-and-run, and trace export use the same channel.

Events: `CPU_STATE_CHANGED`, `DEVICE_STATE_CHANGED`, `MEMORY_TRANSACTION`, `GPU_FRAME_READY`, `INTERRUPT`, `PROCESS_EVENT`, `SYSTEM_ERROR`, plus `TELEMETRY` for the dashboard.

The worker executes a configurable batch, then publishes summaries at the preset UI rate. Debugging still steps one instruction at a time. Simulation results do not depend on the display refresh rate.

Presets:

| Preset | Batch | UI rate | Trace | Bus recording |
| --- | --- | --- | --- | --- |
| EDUCATIONAL | 8 | 12 Hz | on | on |
| NORMAL | 4,000 | 30 Hz | off | on |
| FAST | 20,000 | 30 Hz | off | on |
| MAXIMUM | 80,000 | 30 Hz | off | off |

## Memory optimisation

RAM, VRAM, framebuffers, and disk images are typed arrays. Instruction loops skip trace objects unless tracing is enabled. Inspection copies only the requested memory window. Save/restore transfers `ArrayBuffer`s. Transaction history stays capped at 4,000 entries.

## Rendering optimisation

BAT-VISION writes a back buffer and presents into a front buffer independently of the browser. Dirty rectangles travel with each published frame. If the dirty region is less than half the screen, the worker transfers only that region and the UI compositor patches its local framebuffer. WebGPU and WebGL upload the dirty rectangle when it is smaller than the full screen. Canvas2D uses `putImageData` with the dirty bounds. The virtual GPU still runs when WebGPU is unavailable.

## After engine optimisation

Repeat of `node test/batcomputer-perf.mjs --label after-engine` at `2026-12-19T17:56:59.424Z`:

| Workload | Baseline | After | Change |
| --- | --- | --- | --- |
| Arithmetic throughput | 4.56 million ips | 19.95 million ips | 4.4× |
| Memory read/write | 3.47 million ips | 12.71 million ips | 3.7× |
| BATBOARD transactions | 10.45 million/s | 25.61 million/s | 2.5× |
| Matrix multiplication | 1.14 million ips | 5.79 million ips | 5.1× |
| Framebuffer clear | 19.42 ms | 2.13 ms | 9.1× faster |
| GOTHAM OS run | 295 thousand ips | 1.11 million ips | 3.8× |
| Guest BATScript process | 31.6 thousand ips | 1.13 million ips | 36× |
| Save / restore | 231 ms / 125 ms JSON | 1.12 ms / 0.45 ms typed | no JSON blob |

These numbers are host measurements of the JavaScript engine. They are not virtual clock rates. Recorded after-run: `perf-after.json`.

The arithmetic and memory programs still hit the 2,000,000 instruction cap without `HALT`. That is the same cap used for the baseline, so the throughput comparison remains valid.

## Browser measurements

Desktop Chrome, local static server, after POWER ON:

| Preset | Virtual ips | Worker slice | UI present | UI fps | Renderer | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| NORMAL | about 488,000–513,000 | 3.1–3.6 ms | 0.10 ms | 25–26 | WebGPU | Stage 4 desktop, history 4,000, heap about 5–15 MB |
| MAXIMUM | about 963,000 | 12 ms | 0.10 ms | — | WebGPU | Pause froze the instruction count at 21,348,899 |

Studio `print "HELLO FROM BATSCRIPT"` reached the kernel console. Debugger pause froze the PC, step advanced one instruction, save/load restored the saved PC and registers, and resume continued execution.

A 390×844 mobile viewport in the same desktop Chrome session booted to stage 4, showed the desktop, and reported about 513,000 virtual ips, 3.2 ms worker time, 25 UI fps, and WebGPU. That is viewport emulation, not a physical phone.

GOTHAM OS currently redraws the desktop often enough that the published dirty rectangle is usually the full 320×200 frame, 256,000 bytes.

## Remaining bottlenecks

- Each CPU memory access still allocates a bus transaction object when history recording is on.
- GOTHAM OS redraws the desktop frequently, so dirty-region transfer often falls back to a full framebuffer copy.
- The OS does not yet run several independent guest processes, so that acceptance workload is a single guest program.
- Browser UI rate on this host sat near 25–26 fps, below the 30 Hz publish target.
- A physical mobile device pass is still outstanding.

## WebAssembly

Do not port the whole machine yet. After the JavaScript hot-path fixes, the current 320×200 educational workloads are already well above interactive rates. Node arithmetic is about 20 million instructions/s, and the browser worker keeps a MAXIMUM slice near 12 ms. Revisit Rust/WASM only if a later native or high-resolution build shows CPU decode, BATBOARD routing, or rasterisation dominating a profile.

If a port becomes justified, keep the command/event protocol and typed-array machine state as the stable boundary. Candidates, in order: WAYNE-32 execute loop, BATBOARD routing, GPU rasterisation. JavaScript should remain responsible for the interface and educational presentation.

## Native Windows preparation

The same `projects/batcomputer/engine/` modules are the shared simulation engine. A future Tauri shell can host the existing web UI and either the worker or a native adapter that speaks the same command/event protocol. Local persistence can replace IndexedDB behind the existing save/load calls. WAYNE-32, GOTHAM OS, and BATScript should stay single implementations. No Windows application has been built.

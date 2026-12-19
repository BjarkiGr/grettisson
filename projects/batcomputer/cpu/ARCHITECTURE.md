# The CPU project — architecture audit

This note records the CPU sub-project of BATCOMPUTER. The museum expansion rules still apply. Original public URLs under `/projects/the-cpu/` now redirect here.

## Current routes

| Route | Role |
| --- | --- |
| `/projects/batcomputer/cpu/` | Modern 16-core CPU floorplan / cinematic 3D. Vite + TypeScript + Three.js. |
| `/projects/batcomputer/cpu/modern/` | Alias that opens the modern CPU exhibit. |
| `/projects/batcomputer/cpu/8-bit/` | Breadboard 8-bit CPU. Click a part to open gates and transistors. |
| `/projects/batcomputer/cpu/oracle/` | Project Oracle concept package: quantum, tensor, neuromorphic, photonic labs. |
| `/projects/batcomputer/cpu/kids/` | Inside the Computer — CHIP and the apple factory. Separate design language. |

The museum landing lives at `/projects/batcomputer/cpu/museum/`. The modern CPU URL continues to serve the working die.

## Existing engines

- **Modern CPU** (`source/sim/`): in-order 5-stage pipeline, private L1I/L1D, shared L3, DRAM, typed pulses. Snapshots drive the renderer. Events already describe fetch/decode/execute/memory/writeback.
- **8-bit CPU** (`8-bit/js/sim.js`): educational ISA (`LDI`, `LDA`, `ADD`, `STA`, `OUT`, `HLT`, jumps). Micro-steps expose MAR, IR, buses, and control signals. `logic.js` evaluates gates and CMOS transistor pictures.
- **Oracle** (`oracle/js/`): state-vector quantum demo, tensor multiply, neuromorphic transfer, photonic payload timing. Values are simulated.
- **Kids** (`kids/js/factory.js`): binary, addition, and work-splitting helpers for the factory games.

## Incomplete or limited pieces

- The modern ISA is a tiny teaching RISC, not x86/ARM.
- The pipeline is simplified in-order, not full out-of-order issue.
- Oracle is a concept model, not a commercial processor.
- The separate Logic Simulator project is a general circuit editor; the museum Logic Gate Lab is a guided teaching lab, not a replacement.
- WAYNE-32, the planned BATCOMPUTER CPU, is a later milestone and does not replace these exhibits.

## Performance notes

- 32-core mode already drops per-core block detail.
- New labs stay on Canvas/SVG and avoid extra WebGL contexts.
- Simulations are deterministic. Visuals follow engine events rather than unrelated decoration.

## Expansion layout

Each museum laboratory is a static module with its own engine and page:

`logic-gates`, `gpu`, `memory`, `computer`, `silicon`, `thermal`, `code-to-silicon`, `history`, `academy`, `benchmark`, `experiments`, `build-a-cpu`.

Shared pieces live in `shared/`: catalog, event bus, chrome, progress, and the museum visual system.

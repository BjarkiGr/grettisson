# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

Phase 2 — CPU architecture model (work in progress on the site registry).

### Phase 1 — visual foundation

- Dark studio environment (`#08090B`)
- Floating silicon die, fine white circuits, skippable cinematic intro
- Orbit / zoom / pan + reset view

### Phase 2 — architecture

- Coherent **4-core** out-of-order model with named components per core
  (L1I/L1D, frontend, decode, rename, scheduler, ROB, ALUs, AGUs, FPU, TLBs, branch)
- Shared **L3 ring**, on-die **fabric**, memory controllers, I/O complexes
- Pathway **graph** (typed data / control / coherency links with latency hints)
- Structured interconnect ribbons (sim-addressable, separate from decorative fill)
- **Click to select** regions and components; related pathways highlight
- Minimal inspector readout (not a dashboard) — Esc clears, `1`–`4` select cores

## Stack

TypeScript, Three.js, Vite. Simulation data lives under `source/arch/` with no
Three.js imports so the engine can stay render-independent. Production assets
are built into this folder for static hosting at `/projects/the-cpu/`.

## Running locally

```bash
cd projects/the-cpu
npm install
npm run dev          # hot reload
npm run build        # typecheck + write index.html / assets/
npm test             # architecture smoke checks
```

From the repository root after a build:

```bash
npx serve .
# open /projects/the-cpu/
```

## Controls

| Action | How |
| --- | --- |
| Orbit / zoom / pan | drag / scroll / shift-drag |
| Skip intro | **Skip**, `Esc`, `Space`, or `Enter` |
| Reset camera | **Reset view** or `R` |
| Inspect a block | click |
| Clear selection | `Esc` or click empty space |
| Select a core | `1`–`4` |

## Limits

- No cycle-accurate simulation yet (Phase 3)
- Pathway highlight is structural, not driven by live signals (Phase 4)
- Inspector is a single readout, not full instruction tracking (Phase 5)

## Next (Phase 3)

Simulation engine: fetch → decode → execute → memory → writeback, registers and
caches, with the renderer reading sim state rather than inventing motion.

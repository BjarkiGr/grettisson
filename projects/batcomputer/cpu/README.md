# The CPU

CPU sub-project of [BATCOMPUTER](/projects/batcomputer/). Interactive CPU architecture experience for grettisson.is — orthographic floorplan by default, optional cinematic 3D.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

**Live** — floorplan with live simulation data (review).

### Shipped

1. Visual foundation — studio lighting, silicon die, cinematic intro  
2. Architecture model — cores, caches, fabric, pathway graph  
3. Simulation engine — 5-stage pipeline, registers, caches  
4. Electrical viz — typed data/control/coherency pulses  
5. Inspect / follow — selection, route highlight, camera follow  
6. Educational mode — guided lessons  
7. Advanced viz — die / exploded / thermal / signals  
8. Workloads + live stats — presets, IPC, hit rates  
9. Polish & scale — 4 / 8 / 16 / 32 cores  
10. **Floorplan redesign** — orthographic top-down architectural plan as default (16-core 4×4), labeled hierarchy, denser routing, sim-tied activity; cinematic 3D kept as secondary view  
11. **Live data** — pulses and blocks show real instruction payloads, addresses, and register results; narration explains the current operation

## Stack

TypeScript, Three.js, Vite. Sim and arch stay render-independent.

## Running locally

```bash
cd projects/batcomputer/cpu
npm install
npm run dev
npm run build
npm test
```

From repo root after build: `npx serve .` → `/projects/batcomputer/cpu/`.

- Default: 16-core floorplan  
- Dense / sparse: `?cores=4|8|16|32`  
- Cinematic 3D: `?view=cinematic`
- 8-bit breadboard sub-page: `/projects/batcomputer/cpu/8-bit/` — DIY CPU, click a labeled part to open it down to gates and transistors. The main floorplan app is unchanged.
- Museum hub: `/projects/batcomputer/cpu/museum/` — laboratories for logic gates, GPU, memory, silicon, thermal, complete computer, code-to-silicon, history, academy, benchmarks, and experiments. Existing processor URLs are unchanged.

## Controls

| Action | How |
| --- | --- |
| Zoom / pan (floorplan) | scroll / drag |
| Orbit (3D view) | drag |
| Switch Floorplan / 3D | view toggle |
| Skip intro | **Skip**, `Esc`, `Space`, or `Enter` |
| Pause / play sim | **Pause**/Play or `Space` (after intro) |
| Step one cycle | **Step** or `.` |
| Reset simulation | **Reset sim** |
| Core count | cores select (reloads) |
| Speed / workload | selects in sim bar |
| Inspect | click a block |
| Select core | `1`–`9` (within core count) |
| Follow instruction | **Follow** or `F` |
| Lessons | **Learn** or `L` |
| Fit die / reset camera | **Reset view** or `R` |

## Limits

- ISA is a tiny teaching RISC, not x86/ARM
- Pipeline is simplified in-order stages with branch flush (not full OoO issue)
- Pulses follow link polylines; not a full SPICE-level netlist
- Per-core block detail drops on 32 cores for LOD

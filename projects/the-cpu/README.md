# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

**Live** — Phase 9 polish and scale complete.

### Shipped

1. Visual foundation — studio lighting, silicon die, cinematic intro  
2. Architecture model — cores, caches, fabric, pathway graph  
3. Simulation engine — 5-stage pipeline, registers, caches  
4. Electrical viz — typed data/control/coherency pulses  
5. Inspect / follow — selection, route highlight, camera follow  
6. Educational mode — guided lessons  
7. Advanced viz — die / exploded / thermal / signals  
8. Workloads + live stats — presets, IPC, hit rates  
9. **Polish & scale** — 4 / 8 / 16 / 32 cores (`?cores=`), mobile LOD, denser-die framing

## Stack

TypeScript, Three.js, Vite. Sim and arch stay render-independent.

## Running locally

```bash
cd projects/the-cpu
npm install
npm run dev
npm run build
npm test
```

From repo root after build: `npx serve .` → `/projects/the-cpu/`.

Dense dies: `/projects/the-cpu/?cores=16` (also 8 / 32).

## Controls

| Action | How |
| --- | --- |
| Orbit / zoom / pan | drag / scroll / shift-drag |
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
| Reset camera | **Reset view** or `R` |

## Limits

- ISA is a tiny teaching RISC, not x86/ARM
- Pipeline is simplified in-order stages with branch flush (not full OoO issue)
- Pulses follow link polylines; not a full SPICE-level netlist
- Per-core block detail drops on 16+ cores for LOD; 32 is grid-scale tiles

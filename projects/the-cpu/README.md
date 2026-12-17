# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

Phase 8 — workloads and live stats (site registry still `wip`).

### Shipped

1–7. Visual foundation through advanced viz modes  
8. **Workloads** — idle / compute / memory / branchy / demo presets  
   **Live stats** — IPC, L1I/L1D/L3 hit rates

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

## Controls

| Action | How |
| --- | --- |
| Orbit / zoom / pan | drag / scroll / shift-drag |
| Skip intro | **Skip**, `Esc`, `Space`, or `Enter` |
| Pause / play sim | **Pause**/Play or `Space` (after intro) |
| Step one cycle | **Step** or `.` |
| Reset simulation | **Reset sim** |
| Speed | speed select |
| Inspect | click a block |
| Select core | `1`–`4` |
| Follow instruction | **Follow** or `F` |
| Lessons | **Learn** or `L` |
| Reset camera | **Reset view** or `R` |

## Limits

- ISA is a tiny teaching RISC, not x86/ARM
- Pipeline is simplified in-order stages with branch flush (not full OoO issue)
- Pulses follow link polylines; not a full SPICE-level netlist
- Core-count scaling and final polish come in Phase 9

## Next (Phase 9)

Polish, mobile LOD, and scale toward denser core counts.

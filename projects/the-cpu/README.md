# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

Phase 5 — inspect and track (site registry still `wip`).

### Shipped

1. **Visual foundation** — dark studio die, circuits, cinematic intro, camera
2. **Architecture** — 4-core OoO component graph, pathways, click-to-inspect
3. **Simulation** — fetch → writeback on 4 cores, registers, L1/L3/DRAM, controls
4. **Electrical viz** — typed pulses along architecture links from sim signals
5. **Interaction** — pipeline tracker for the selected core, **Follow** camera (`F`)
   that tracks an in-flight instruction through stages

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
| Reset camera | **Reset view** or `R` |

## Limits

- ISA is a tiny teaching RISC, not x86/ARM
- Pipeline is simplified in-order stages with branch flush (not full OoO issue)
- Pulses follow link polylines; not a full SPICE-level netlist
- Educational lessons not shipped yet (Phase 6)

## Next (Phase 6)

Educational mode: guided instruction journey plus advanced lesson modules.

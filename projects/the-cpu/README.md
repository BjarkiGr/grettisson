# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

Phase 3 — simulation engine (site registry still `wip`).

### Shipped

1. **Visual foundation** — dark studio die, circuits, cinematic intro, camera
2. **Architecture** — 4-core OoO component graph, pathways, click-to-inspect
3. **Simulation** — fetch → decode → execute → memory → writeback on 4 cores,
   register files, L1I/L1D + shared L3 + DRAM, play/pause/step/speed;
   die emissive activity and pathway highlights driven by real sim snapshots
   (`source/sim/` has **no** Three.js imports)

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
| Reset camera | **Reset view** or `R` |

## Limits

- ISA is a tiny teaching RISC, not x86/ARM
- Pipeline is simplified in-order stages with branch flush (not full OoO issue)
- Electrical pulses still coarse (Phase 4 refines typed signal flow)
- No instruction-follow camera yet (Phase 5)

## Next (Phase 4)

Electrical visualization: fine pathway pulses typed by data/control/coherency,
driven directly from `SimSnapshot.signals`.

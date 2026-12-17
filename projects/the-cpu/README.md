# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

## Status

Phase 6 — educational mode (site registry still `wip`).

### Shipped

1. **Visual foundation** — dark studio die, circuits, cinematic intro, camera
2. **Architecture** — 4-core OoO component graph, pathways, click-to-inspect
3. **Simulation** — fetch → writeback on 4 cores, registers, L1/L3/DRAM, controls
4. **Electrical viz** — typed pulses along architecture links from sim signals
5. **Interaction** — pipeline tracker, Follow camera (`F`)
6. **Education** — Learn panel (`L`) with instruction journey, coherence, and
   pipeline lessons; steps focus die regions and can slow the sim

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
- Advanced viz modes (exploded / thermal) come in Phase 7

## Next (Phase 7)

Advanced visualizations: exploded layers, thermal view, signal-trace emphasis.

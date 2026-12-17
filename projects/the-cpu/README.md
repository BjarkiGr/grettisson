# The CPU

Interactive 3D CPU architecture experience for grettisson.is.

**Tagline:** Don't just show people what a CPU looks like. Let them watch one think.

Phase 1 ships the visual foundation: a photorealistic-feeling silicon die,
fine circuit pathways, a short skippable cinematic intro, and smooth camera
controls. Simulation, workloads, and educational modes come in later phases.

## Status

Phase 1 — visual foundation (work in progress on the site registry).

- Dark studio environment (`#08090B`)
- Floating silicon die with 4 core tiles, L3/cache bands, memory controllers,
  I/O complexes, and on-die fabric
- Procedural bright-white circuit pathways (thousands of fine segments)
- Cinematic intro: near-black → outline → approach → illuminate → awaken
- Orbit / zoom / pan camera with damping; reset view
- Minimal chrome only (skip + reset)

## Stack

TypeScript, Three.js, Vite. Production assets are built into this folder so
the static grettisson.is site can serve `/projects/the-cpu/` with no server
build step.

## Running locally

Install once from this directory:

```bash
cd projects/the-cpu
npm install
```

### Development (hot reload)

```bash
npm run dev
```

Open the URL Vite prints (default `http://127.0.0.1:5173/projects/the-cpu/`).

### Production build

```bash
npm run build
```

This typechecks and writes `index.html` + `assets/` into this directory.

### From the repository root (static server)

After a build, any static server works — same pattern as the other projects:

```bash
# from repository root
npx serve .
# then open /projects/the-cpu/
```

Or VS Code **Live Server** on port 5501 →
`http://127.0.0.1:5501/projects/the-cpu/`.

## Controls

| Action | How |
| --- | --- |
| Orbit | drag |
| Zoom | scroll / pinch |
| Pan | shift-drag |
| Skip intro | **Skip** button, `Esc`, `Space`, or `Enter` |
| Reset camera | **Reset view** or `R` |

## Phase 1 limits

Honest notes about what this is not yet:

- No instruction simulation, caches, or register state
- Region glow and signal pulses are decorative idle motion, not sim-driven
- Circuit traces are procedural geometry, not a netlist
- Mobile is graceful but desktop-first; extreme zoom LOD is later

## Next (Phase 2)

Coherent 4-core architectural model: named components inside each core,
pathway graph between cores / L3 / memory controllers, and selectable
regions that the later simulation engine can drive.

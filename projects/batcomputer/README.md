# BATCOMPUTER

Wayne Enterprises Advanced Systems Division.

**Slogan:** A computer built from first principles.

## Status

The virtual machine is installed. Current site version: **v1.6.3**. POWER ON resets WAYNE-32, executes WAYNE BIOS from ROM, loads the GOTHAM OS bootloader and kernel from BATVAULT, and presents the desktop from the BAT-VISION framebuffer. SHUTDOWN powers the machine off and keeps BATVAULT files. HARD RESET clears the local IndexedDB cache and BATVAULT files, then boots a fresh machine. Every installed component has a die-style drawing of its real internals. GOTHAM OS is a usable 320×200 desktop with windows, applications, and persistent files.

The CPU museum under `/projects/batcomputer/cpu/` remains a separate set of teaching exhibits.

## Routes

| Route | Role |
| --- | --- |
| `/projects/batcomputer/` | BATBOARD hub, POWER ON, SHUTDOWN, HARD RESET, and component inspector |
| `/projects/batcomputer/guide/` | Simple guide for starting the machine and using GOTHAM OS |
| `/projects/batcomputer/history/` | Version history from the CPU museum through the current release |
| `/projects/batcomputer/components/` | Drawings of every installed component |
| `/projects/batcomputer/architecture/` | Complete architecture drawing, memory map, and device registers |
| `/projects/batcomputer/os/` | GOTHAM OS manual |
| `/projects/batcomputer/language/` | BATScript language manual |
| `/projects/batcomputer/hardware/` | Hardware inventory |
| `/projects/batcomputer/cpu/` | Preserved CPU museum |
| `/projects/batcomputer/monitor/` | BATMONITOR framebuffer inspection |
| `/projects/batcomputer/studio/` | WAYNE LABS BATScript compiler |
| `/projects/batcomputer/debugger/` | BATDEBUG |
| `/projects/batcomputer/performance/` | Virtual and host performance dashboard |
| `/projects/batcomputer/simulator/` | BATSCAN and signal analyser |
| other `/projects/batcomputer/*/` labs | Live inspectors for the same machine |

Legacy URLs under `/projects/the-cpu/` redirect to the matching CPU museum page.

## Running locally

Serve the repository root as a static site, then open `/projects/batcomputer/`.

Engine checks:

```bash
node test/batcomputer-engine.mjs
node test/batcomputer-smoke.mjs
node test/batcomputer-perf.mjs --label after-engine
```

The measured audit is in `PERFORMANCE.md`.

CPU exhibit development:

```bash
cd projects/batcomputer/cpu
npm install
npm run dev
npm run build
npm test
```

## Model limits

WAYNE-32, BATBOARD, BAT-VISION, and the power/thermal readings are educational simulations. They are not transistor-level or cycle-accurate models of a physical computer. The network adapter stays on an isolated internal network.

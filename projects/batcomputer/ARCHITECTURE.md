# BATCOMPUTER architecture

## Milestone 0 — repository audit

grettisson.is is a static multi-project site. The homepage is driven by `projects-data.js`. There is no root bundler. Hosting is GitHub Pages. The repository has no `_redirects`, `vercel.json`, or `.htaccess`, so legacy URLs are preserved with static redirect pages.

Before this refactor, the computing project lived at `/projects/the-cpu/`:

- Modern 16-core CPU: Vite + TypeScript + Three.js, teaching RISC, pipeline, caches.
- 8-bit breadboard: micro-stepped CPU simulation.
- PROJECT ORACLE: concept engines.
- Inside the Computer: kids edition with a separate visual identity.
- Museum laboratories: logic gates, GPU, memory, complete computer, silicon, thermal, build-a-cpu, code-to-silicon, history, academy, benchmark, experiments.

Those engines remain separate teaching exhibits. The complete-computer page was a scenario diagram, not a runnable operating system. No unified virtual machine, filesystem, boot firmware, or guest GPU existed.

Unrelated projects were left unchanged except for the homepage card and noscript link that now open BATCOMPUTER.

## Folder structure

```
projects/batcomputer/
  index.html                 BATBOARD hub
  architecture/              architecture overview
  hardware/                  hardware inventory
  css/hub.css                Wayne Enterprises visual tokens
  js/catalog.js              routes, components, laboratories
  js/chrome.js               shared BATCOMPUTER navigation
  js/hub.js                  board selection, pan, zoom, POWER ON status
  js/lab-page.js             reserved laboratory pages
  js/overview.js             architecture and hardware pages
  cpu/                       migrated CPU sub-project
  gpu/ memory/ motherboard/ storage/ display/
  audio/ network/ logic/ silicon/ thermal/
  os/ monitor/ studio/ simulator/ debugger/
projects/the-cpu/            legacy redirect stubs only
```

## Public routes

| New route | Source |
| --- | --- |
| `/projects/batcomputer/` | New hub |
| `/projects/batcomputer/architecture/` | New overview |
| `/projects/batcomputer/hardware/` | New inventory |
| `/projects/batcomputer/cpu/` | Former `/projects/the-cpu/` |
| `/projects/batcomputer/cpu/modern/` | Alias to the modern CPU exhibit |
| `/projects/batcomputer/cpu/oracle/` | Former `/projects/the-cpu/oracle/` |
| `/projects/batcomputer/cpu/8-bit/` | Former `/projects/the-cpu/8-bit/` |
| `/projects/batcomputer/cpu/kids/` | Former `/projects/the-cpu/kids/` |
| `/projects/batcomputer/cpu/museum/` and museum labs | Former `/projects/the-cpu/...` museum pages |
| `/projects/batcomputer/gpu/` and later lab names | Reserved BATCOMPUTER laboratories |

Existing museum labs stay under the CPU sub-project. A later GPU laboratory at `/projects/batcomputer/gpu/` is reserved for BAT-VISION and does not replace `/projects/batcomputer/cpu/gpu/`.

## Shared components

- `js/catalog.js` is the BATCOMPUTER route and component map.
- `js/chrome.js` mounts the shared laboratory navigation.
- CPU museum chrome, catalog, progress, and bus helpers remain in `cpu/shared/`.
- Kids, 8-bit, and Oracle keep their own stylesheets and page chrome, with BATCOMPUTER breadcrumbs added.

## Legacy URL handling

Each former CPU page has a stub at the old path. The stub sets a canonical URL, calls `location.replace`, and shows a fallback link. Query strings and hashes are preserved. This is client-side redirection, not an HTTP 301.

## Virtual machine

`projects/batcomputer/engine/` is a vanilla ES-module machine:

- WAYNE-32 CPU, assembler, and disassembler
- 1 MB RAM, 64 KB ROM, BATBOARD transaction log
- BATVAULT disk and filesystem
- interrupt, DMA, timer, keyboard, mouse, audio, and isolated network devices
- BAT-VISION command GPU and 320×200 framebuffer
- WAYNE BIOS, bootloader, and GOTHAM OS kernel assembled as WAYNE-32 code
- BATScript compiler that emits WAYNE-32, never `eval`

POWER ON executes that firmware. The desktop pixels come from GPU commands issued by the kernel. Guest BATScript reaches the console and GPU through system calls.

Visitor documentation:

- `/projects/batcomputer/architecture/` is the complete component drawing, software stack, memory map, and MMIO table.
- `/projects/batcomputer/os/` is the GOTHAM OS manual: boot stages, kernel memory, interrupts, system calls, desktop, and shell.
- `/projects/batcomputer/language/` is the BATScript manual: syntax, values, statements, operators, functions, builtins, and compilation.
- `GOTHAM.md` and `BATSCRIPT.md` are the same manuals in the repository.

The browser edition runs that engine in a Web Worker. The UI sends `POWER_ON`, `PAUSE`, `STEP`, `SAVE_STATE`, and inspection commands, and receives batched state and framebuffer events. See `PERFORMANCE.md` for the measured audit.

GOTHAM OS desktop drawing and window management run as WAYNE-32 kernel code. `engine/gotham.js` remains the documented host-assisted service layer for filesystem commands, shell parsing, and application text buffers. BAT-VISION still produces every desktop pixel. Component drawings are unchanged.

Power and thermal numbers are labelled simulated. The network adapter does not open the public internet.

## Milestone 1 test results

- `projects/batcomputer/cpu`: `npm test` passed, including modern CPU smoke tests, 8-bit, Oracle, kids factory, and museum engines.
- `node test/homepage-smoke.mjs` passed with the BATCOMPUTER card and the redirect-only `projects/the-cpu` folder.
- `node test/batcomputer-smoke.mjs` passed for hub routes, migrated CPU labs, and every legacy stub.
- Local HTTP checks returned 200 for the hub, CPU exhibits, museum labs, reserved laboratories, and legacy URLs.
- Browser checks: homepage card opens the hub; GPU selection updates the inspector; POWER ON reports the machine is offline; modern CPU cycles advance; 8-bit addition outputs 8; Oracle runs and applies a Hadamard gate; kids tour opens; logic AND of 1 and 1 outputs 1; GPU lab adds arrays; memory lab reports cache hits; thermal temperature changes while running; code-to-silicon prints 8; benchmark compare reports cycle counts; `/projects/the-cpu/oracle/` lands on the migrated Oracle page.

## Engine checks

`node test/batcomputer-engine.mjs` assembles an addition program, boots the machine to the desktop, and runs a BATScript print program through the kernel.

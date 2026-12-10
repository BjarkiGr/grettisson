# Logic Simulator

A browser-based digital logic simulator built with pure HTML, CSS and vanilla
JavaScript (ES modules — no frameworks, no build step, no backend). Place
components on a canvas, wire them together and watch logic signals propagate.
Circuits can be saved as reusable **presets** (sub-circuits with their own
pins) so you can build larger designs from them — the long-term goal, a
working 8-bit CPU assembled from individual components, is now built in as
the reusable `CPU8` component.

Part of the grettisson.is project collection.

## Status

Implemented and tested:

- **Circuit editor** — drag-and-drop, zoom/pan, grid snapping, selection,
  movement, deletion, pin-to-pin wiring, undo/redo.
- **Combinational gates** — AND, OR, NOT, NAND, NOR, XOR, XNOR.
- **I/O** — Switch, LED, HIGH, LOW, Clock, Bus Input, Bus Output.
- **Sequential** — D flip-flop, Register, Counter (clock-edge triggered).
- **Arithmetic** — Half Adder, Full Adder, n-bit Adder, ALU.
- **Routing** — 2:1 and 4:1 multiplexers, 2:4 and 3:8 decoders.
- **Memory** — RAM (sync write / async read) and ROM.
- **Simulation engine** — event-driven, deterministic, multi-bit buses,
  clock ticks, and combinational-feedback (oscillation) detection.
- **Simulation controls** — Run / Pause, single Step, adjustable speed.
- **Hierarchical presets** — save any circuit (with In/Out ports) as a reusable
  component and wire presets into bigger designs.
- **Save/load** — JSON + localStorage, plus file export/import.
- **CPU** — a complete 8-bit CPU (`CPU8`) assembled from the parts above:
  program counter, instruction/operand registers, ALU, accumulator, RAM data
  memory, ROM program memory, a mod-3 micro-sequencer and a combinational
  control unit. Drop it on a canvas, feed it a clock and a reset, and it
  fetches / decodes / executes a 2-byte instruction set (LOAD, STORE, ADD,
  SUB, JMP, JZ, HALT, NOP), exposing ACC / PC / IR / ZERO / CARRY / HALTED.
- **Examples** — Basic Gates, Half Adder, 4-bit Adder, 8-bit Register, RAM Demo,
  an 8-bit CPU flat circuit, and the CPU8 component demo.

Next (not yet built — no placeholder features are shipped for them):

- **Assembly editor and debugging tools** for the CPU (assembler, breakpoints,
  a register / memory watch).

## Running it

The app uses ES modules and `fetch`, so it must be served over HTTP — it will
not work from `file://`. From the repository root, use any static server:

- VS Code **Live Server** (already configured for port 5501 in this repo), then
  open `http://127.0.0.1:5501/projects/logic-simulator/`.
- Or `npx serve .` and open the printed URL plus `/projects/logic-simulator/`.

On first open the Half Adder example loads automatically; use **Open** in the
toolbar for the other examples.

## Controls

| Action | How |
| --- | --- |
| Place a component | Drag it from the left library onto the canvas, or click it then click the canvas |
| Move a component | Drag it |
| Wire pins | Drag from one pin to another (output to input) |
| Toggle a switch | Click it |
| Select | Click a component or a wire |
| Delete selection | `Delete` / `Backspace`, or the Delete button |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Shift+Z` (or `Ctrl+Y`) |
| Zoom | Mouse wheel (zooms toward the cursor) |
| Pan | Drag empty canvas, or middle-mouse drag |
| Run / Pause | Toolbar **Run** button — ticks the simulation clock |
| Step | Toolbar **Step** button — advance one clock tick |
| Speed | Toolbar speed selector (ticks per second) |
| Cancel wiring / placement | `Escape` |

## Building a preset

1. Build a circuit and add **In** (PORT_IN) and **Out** (PORT_OUT) components
   from the *Ports* category to mark its boundaries; wire them to the logic.
2. Click **Make Preset** in the toolbar and give it a name.
3. It appears under **Presets** in the library. Drag it onto any canvas — it
   behaves as a single component with its own pins, and sequential presets are
   clocked in sync with the parent circuit.

## Architecture

```
src/
  main.js                 entry point: builds and wires everything
  core/
    value.js              signal values + bus arithmetic (bits, add, negate)
    registry.js           component-type registry
    component.js          component instances, pin resolution, geometry
    circuit.js            circuit model (components, wires, connect)
    simulator.js          event-driven engine: settle, tick, sequential edges
    macros.js             preset (macro) library + localStorage persistence
    serializer.js         JSON + localStorage + file export/import
    history.js            undo/redo snapshot stack
  components/
    gates.js io.js sequential.js arithmetic.js routing.js memory.js macro.js
    misc.js cpu.js
    index.js              registers all component types
  editor/
    camera.js renderer.js interactions.js library.js properties.js
  ui/
    toolbar.js statusbar.js modal.js
examples/                 example circuits (JSON)
tools/make-examples.mjs      regenerates the example JSON files
tools/make-cpu.mjs           regenerates the flat 8-bit CPU example
tools/make-cpu8-example.mjs  regenerates the CPU8 component example
test/                     Node smoke tests (no DOM required)
```

The engine, registry, circuit model, serializer, history and macro library are
pure logic with no DOM dependency, so they are unit-tested directly in Node.
The editor and UI modules are thin layers over them.

### Simulation model

Combinational logic settles via a dirty-wave queue (`settle()`): each dirty
component re-evaluates from its inputs, and changed outputs push into the
inputs they drive until stable. `tick()` advances a time counter, applies
clock-edge state updates (`onEdge`) to sequential components, ticks child
presets, then re-settles — so nested sequential logic stays in sync. A
wave-count guard reports combinational feedback instead of hanging.

### Extending it

Register a definition (metadata + an `evaluate` function) in `src/components/`
and import it from `index.js`. Pin widths can be fixed or driven by a prop
(`width: 'W'` / `'AW'`), and the value model already handles multi-bit buses,
so new components compose with the existing ones.

## Tests

```
node projects/logic-simulator/test/smoke.mjs          # core engine + Phase 1
node projects/logic-simulator/test/advanced-smoke.mjs # sequential + advanced parts
node projects/logic-simulator/test/macro-smoke.mjs    # hierarchical presets
node projects/logic-simulator/test/examples-smoke.mjs # example circuits
node projects/logic-simulator/test/cpu-smoke.mjs      # the flat 8-bit CPU example
node projects/logic-simulator/test/cpu8-smoke.mjs     # the CPU8 component
node projects/logic-simulator/test/dom-smoke.mjs      # boots the real app (fake DOM)
```

Regenerate the examples with `node projects/logic-simulator/tools/make-examples.mjs`
(`tools/make-cpu.mjs` and `tools/make-cpu8-example.mjs` rebuild the two CPU examples).
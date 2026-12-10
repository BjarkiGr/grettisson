// =========================================================
// Hierarchical presets: PORT_IN / PORT_OUT boundary components and
// the MACRO component that simulates a saved sub-circuit as a single
// reusable block with its own pins.
//
// A MACRO owns a nested Circuit + Simulator (built lazily from the
// macro's serialized data). The parent simulator settles/ticks it like
// any other component, so presets compose into larger designs.
// =========================================================
import { register } from '../core/registry.js';
import { getMacro, registerMacro, nextMacroId, saveUserMacro } from '../core/macros.js';
import { toJson, fromJson } from '../core/serializer.js';
import { Simulator } from '../core/simulator.js';
import { defaultValue } from '../core/value.js';

// PORT_IN: an external input port. The enclosing MACRO drives comp._value
// from its input pin; evaluate() puts it on the output.
register({
  type: 'PORT_IN',
  label: 'In',
  category: 'Ports',
  widthProp: 'width',
  width: 1,
  inputs: [],
  outputs: [{ name: 'Q', width: 'W' }],
  size: { w: 48, h: 40 },
  defaultProps: () => ({ width: 1, name: '' }),
  evaluate(comp) {
    const w = comp.props.width || 1;
    comp.out[0] = comp._value !== undefined ? comp._value : defaultValue(w);
  },
});

// PORT_OUT: an external output port. The MACRO reads comp.in[0].
register({
  type: 'PORT_OUT',
  label: 'Out',
  category: 'Ports',
  widthProp: 'width',
  width: 1,
  inputs: [{ name: 'A', width: 'W' }],
  outputs: [],
  size: { w: 48, h: 40 },
  defaultProps: () => ({ width: 1, name: '' }),
  evaluate() { /* sink */ },
});

// MACRO: a reusable sub-circuit. Its pins come from the referenced macro.
register({
  type: 'MACRO',
  label: 'Preset',
  category: 'Presets',
  size(comp) {
    const macro = getMacro(comp.props.macroId);
    if (!macro) return { w: 120, h: 72 };
    const n = Math.max(macro.inputs.length, macro.outputs.length, 1);
    return { w: 132, h: Math.max(64, n * 22 + 24) };
  },
  getPins(props) {
    const macro = getMacro(props && props.macroId);
    if (!macro) return { inputs: [], outputs: [] };
    return { inputs: macro.inputs, outputs: macro.outputs };
  },
  evaluate(comp) {
    const macro = getMacro(comp.props.macroId);
    if (!macro) return;
    if (!comp._sub || comp._subMacroId !== comp.props.macroId) {
      comp._sub = fromJson(macro.data);
      comp._subSim = new Simulator(comp._sub);
      comp._subMacroId = comp.props.macroId;
    }
    const sub = comp._sub;
    macro.inputs.forEach((pin, i) => {
      const port = sub.getComponent(pin.portId);
      if (port) port._value = comp.in[i];
    });
    comp._subSim.settle();
    macro.outputs.forEach((pin, j) => {
      const port = sub.getComponent(pin.portId);
      comp.out[j] = port ? port.in[0] : defaultValue(pin.width);
    });
  },
});

// Convert a circuit (containing PORT_IN / PORT_OUT components) into a
// macro definition and register + persist it. Ports are ordered
// top-to-bottom, then left-to-right, so pin order matches the layout.
export function circuitToMacro(circuit, name) {
  const portIns = [];
  const portOuts = [];
  for (const comp of circuit.components.values()) {
    if (comp.type === 'PORT_IN') portIns.push(comp);
    else if (comp.type === 'PORT_OUT') portOuts.push(comp);
  }
  portIns.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  portOuts.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  const inputs = portIns.map((c) => ({ name: c.props.name || 'in', width: c.props.width || 1, portId: c.id }));
  const outputs = portOuts.map((c) => ({ name: c.props.name || 'out', width: c.props.width || 1, portId: c.id }));
  const macro = {
    id: nextMacroId(),
    name: name || circuit.name || 'Preset',
    builtin: false,
    data: toJson(circuit),
    inputs,
    outputs,
  };
  registerMacro(macro);
  saveUserMacro(macro);
  return macro;
}
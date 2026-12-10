// =========================================================
// Application entry point. Builds the circuit, simulator, history
// and editor, then wires the library / properties / toolbar /
// statusbar / modal panels to them.
// =========================================================
import './components/index.js'; // registers every component type
import { Circuit } from './core/circuit.js';
import { Simulator } from './core/simulator.js';
import { History } from './core/history.js';
import {
  toJson, saveProject, getProjectData, deleteProject,
  downloadJson, readFileAsCircuit,
} from './core/serializer.js';
import { loadUserMacros } from './core/macros.js';
import { circuitToMacro } from './components/macro.js';
import { Editor } from './editor/interactions.js';
import { Library } from './editor/library.js';
import { Properties } from './editor/properties.js';
import { Toolbar } from './ui/toolbar.js';
import { Statusbar } from './ui/statusbar.js';
import { Modal } from './ui/modal.js';

function boot() {
  const canvas = document.getElementById('workspace-canvas');
  const libraryRoot = document.getElementById('library');
  const propertiesRoot = document.getElementById('properties');
  const toolbarRoot = document.getElementById('toolbar');
  const statusRoot = document.getElementById('statusbar');
  if (!canvas || !libraryRoot || !propertiesRoot || !toolbarRoot || !statusRoot) {
    console.error('logic-simulator: missing required DOM elements');
    return;
  }

  // Restore any user-saved presets before anything can reference them.
  loadUserMacros();

  const circuit = new Circuit();
  const simulator = new Simulator(circuit);
  const history = new History(circuit);

  let properties, toolbar, statusbar, modal, library;

  const editor = new Editor(canvas, {
    circuit,
    simulator,
    history,
    onChange: () => {
      if (properties) properties.update();
      if (statusbar) statusbar.update();
      if (toolbar) {
        toolbar.update({
          canUndo: history.canUndo(),
          canRedo: history.canRedo(),
          grid: editor.view.grid,
          simRunning: editor.simRunning,
          simSpeed: editor.simSpeed,
        });
      }
    },
    onLog: (msg) => { if (statusbar) statusbar.log(msg); },
  });

  statusbar = new Statusbar(statusRoot, editor);
  properties = new Properties(propertiesRoot, editor);
  library = new Library(libraryRoot, editor);

  modal = new Modal({
    onSaveAs: (name) => {
      circuit.name = name;
      if (saveProject(name, circuit)) statusbar.log('saved "' + name + '"');
      else statusbar.log('save failed (storage unavailable)');
    },
    onOpenExample: (data) => { editor.load(data); },
    onOpenSaved: (name) => {
      const data = getProjectData(name);
      if (data) editor.load(data);
      else statusbar.log('could not load "' + name + '"');
    },
    onDeleteSaved: (name) => {
      deleteProject(name);
      statusbar.log('deleted "' + name + '"');
      modal.open(circuit.name);
    },
  });

  toolbar = new Toolbar(toolbarRoot, {
    onNew: () => editor.newCircuit('Untitled'),
    onSave: () => modal.open(circuit.name),
    onOpen: () => modal.open(circuit.name),
    onExport: () => { downloadJson(circuit); statusbar.log('exported JSON'); },
    onImport: (file) => {
      readFileAsCircuit(file)
        .then((c) => { editor.load(toJson(c)); statusbar.log('imported ' + file.name); })
        .catch((err) => statusbar.log('import failed: ' + err.message));
    },
    onUndo: () => editor.undo(),
    onRedo: () => editor.redo(),
    onDelete: () => editor.deleteSelection(),
    onToggleGrid: () => editor.toggleGrid(),
    onToggleSim: () => editor.toggleSim(),
    onStep: () => editor.stepSim(),
    onSpeed: (tps) => editor.setSpeed(tps),
    onMakePreset: () => {
      const hasPorts = [...circuit.components.values()]
        .some((c) => c.type === 'PORT_IN' || c.type === 'PORT_OUT');
      if (!hasPorts) {
        statusbar.log('add In/Out ports to the circuit before making a preset');
        return;
      }
      const name = window.prompt('Preset name:', circuit.name || 'My Preset');
      if (!name) return;
      const macro = circuitToMacro(circuit, name.trim());
      library.render();
      statusbar.log('created preset "' + macro.name + '" (' +
        macro.inputs.length + ' in, ' + macro.outputs.length + ' out)');
    },
  });

  // Initial paint + UI sync.
  toolbar.update({
    canUndo: history.canUndo(), canRedo: history.canRedo(), grid: editor.view.grid,
    simRunning: editor.simRunning, simSpeed: editor.simSpeed,
  });
  properties.update();
  statusbar.update();
  editor.refresh();

  window.addEventListener('resize', () => editor.refresh());

  // Auto-load the half-adder example so the app demonstrates itself on
  // first open. Falls back to an empty canvas if the fetch fails.
  fetch('examples/half-adder.json')
    .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then((data) => editor.load(data))
    .catch(() => {
      statusbar.log('ready - drag a component from the library, or use Open');
      editor.refresh();
    });
}

// Guarded so this entry point can be imported (and its import graph
// validated) in a DOM-less environment such as the Node smoke test.
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
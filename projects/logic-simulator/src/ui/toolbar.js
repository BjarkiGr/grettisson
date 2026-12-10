// =========================================================
// Top toolbar: file actions, edit actions, simulation controls
// (Run/Pause, Step, speed) and "Make Preset". Buttons delegate
// to handlers supplied by main.js; update() reflects state.
// =========================================================
export class Toolbar {
  constructor(root, handlers) {
    this.root = root;
    this.handlers = handlers;
    this.buttons = {};
    this.render();
  }

  render() {
    this.root.innerHTML = '';
    this.buttons = {};
    const mk = (id, label, title, fn, cls) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.className = 'tool-btn' + (cls ? ' ' + cls : '');
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', fn);
      this.root.appendChild(b);
      this.buttons[id] = b;
      return b;
    };
    const sep = () => {
      const s = document.createElement('span');
      s.className = 'tool-sep';
      this.root.appendChild(s);
    };

    mk('tb-new', 'New', 'Start a new circuit', this.handlers.onNew);
    mk('tb-save', 'Save', 'Save to this browser', this.handlers.onSave);
    mk('tb-open', 'Open', 'Open a saved circuit or an example', this.handlers.onOpen);
    mk('tb-export', 'Export', 'Download the circuit as JSON', this.handlers.onExport);

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.id = 'tb-import-file';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) this.handlers.onImport(file);
      e.target.value = '';
    });
    this.root.appendChild(fileInput);
    mk('tb-import', 'Import', 'Load a circuit from a JSON file', () => fileInput.click());

    sep();
    mk('tb-undo', 'Undo', 'Undo (Ctrl+Z)', this.handlers.onUndo);
    mk('tb-redo', 'Redo', 'Redo (Ctrl+Shift+Z)', this.handlers.onRedo);
    mk('tb-delete', 'Delete', 'Delete the selection (Del)', this.handlers.onDelete, 'danger');
    mk('tb-grid', 'Grid', 'Toggle grid snapping', this.handlers.onToggleGrid);

    sep();
    this.runBtn = mk('tb-run', 'Run', 'Run the simulation clock', this.handlers.onToggleSim, 'sim');
    mk('tb-step', 'Step', 'Advance one clock tick', this.handlers.onStep);
    const speedWrap = document.createElement('label');
    speedWrap.className = 'tool-speed';
    const speedLabel = document.createElement('span');
    speedLabel.textContent = 'Speed';
    const speedSelect = document.createElement('select');
    speedSelect.id = 'tb-speed';
    speedSelect.className = 'tool-select';
    speedSelect.title = 'Simulation speed (ticks per second)';
    for (const tps of [1, 2, 4, 8, 16, 32]) {
      const opt = document.createElement('option');
      opt.value = String(tps);
      opt.textContent = tps + '/s';
      if (tps === 4) opt.selected = true;
      speedSelect.appendChild(opt);
    }
    speedSelect.addEventListener('change', () => this.handlers.onSpeed(Number(speedSelect.value)));
    speedWrap.appendChild(speedLabel);
    speedWrap.appendChild(speedSelect);
    this.root.appendChild(speedWrap);
    this.speedSelect = speedSelect;

    sep();
    mk('tb-preset', 'Make Preset', 'Save the current circuit as a reusable preset', this.handlers.onMakePreset, 'preset');
  }

  update(state) {
    if (this.buttons['tb-undo']) this.buttons['tb-undo'].disabled = !state.canUndo;
    if (this.buttons['tb-redo']) this.buttons['tb-redo'].disabled = !state.canRedo;
    if (this.buttons['tb-grid']) this.buttons['tb-grid'].classList.toggle('active', !!state.grid);
    if (this.runBtn) {
      this.runBtn.textContent = state.simRunning ? 'Pause' : 'Run';
      this.runBtn.classList.toggle('active', !!state.simRunning);
    }
    if (this.speedSelect && state.simSpeed) this.speedSelect.value = String(state.simSpeed);
  }
}
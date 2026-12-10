// =========================================================
// Bottom status panel: circuit / simulation statistics plus a
// short rolling log of simulation and editing events.
// =========================================================
export class Statusbar {
  constructor(root, editor) {
    this.root = root;
    this.editor = editor;
    this.logLines = [];
  }

  log(message) {
    const time = new Date().toLocaleTimeString();
    this.logLines.unshift(time + '  ' + message);
    if (this.logLines.length > 60) this.logLines.pop();
    this.update();
  }

  update() {
    if (!this.root || !this.editor) return;
    const sim = this.editor.simulator;
    const circuit = this.editor.circuit;
    const cam = this.editor.camera;
    this.root.innerHTML = '';

    const stats = document.createElement('div');
    stats.className = 'status-stats';
    const running = this.editor.simRunning ? 'running' : 'paused';
    const status = sim.oscillating ? 'OSCILLATING' : 'settled';
    stats.textContent =
      circuit.components.size + ' comps · ' +
      circuit.wires.length + ' wires · ' +
      't=' + sim.time + ' · ' +
      'zoom ' + Math.round(cam.zoom * 100) + '% · ' +
      running + ' · ' + status;
    this.root.appendChild(stats);

    const log = document.createElement('div');
    log.className = 'status-log';
    if (!this.logLines.length) {
      const empty = document.createElement('span');
      empty.className = 'status-log-empty';
      empty.textContent = 'ready';
      log.appendChild(empty);
    } else {
      for (const line of this.logLines.slice(0, 6)) {
        const row = document.createElement('div');
        row.className = 'status-log-line';
        row.textContent = line;
        log.appendChild(row);
      }
    }
    this.root.appendChild(log);
  }
}
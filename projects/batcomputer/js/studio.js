import { mountChrome } from './chrome.js';
import { compile, EXAMPLES } from '../engine/batscript.js';
import { powerOn, getMachine, bindMonitor, persistMachine } from './runtime.js';

mountChrome('studio');
const root = document.getElementById('lab-root');
root.innerHTML = `
  <p class="kicker">WAYNE LABS</p>
  <h1>BATScript studio</h1>
  <p class="lede">BATScript compiles to WAYNE-32 machine code. The guest program runs on the virtual CPU and reaches the screen only through GOTHAM OS system calls.</p>
  <div class="studio-grid">
    <section class="panel">
      <label for="source">Source</label>
      <textarea id="source" rows="16" spellcheck="false">${EXAMPLES.hello}</textarea>
      <div class="board-toolbar">
        <button type="button" id="compile">Compile</button>
        <button type="button" id="run">Compile and run</button>
        <button type="button" id="example-graphics">Graphics example</button>
      </div>
      <pre id="asm" class="trace"></pre>
    </section>
    <section class="panel">
      <h2>BATMONITOR</h2>
      <canvas id="monitor" class="monitor"></canvas>
      <h2>Output</h2>
      <pre id="output" class="trace"></pre>
      <h2>Registers</h2>
      <pre id="regs" class="trace"></pre>
    </section>
  </div>
`;

const source = document.getElementById('source');
const asm = document.getElementById('asm');
const output = document.getElementById('output');
const regs = document.getElementById('regs');
bindMonitor(document.getElementById('monitor'));

function showCompile(result) {
  asm.textContent = result.listing.map((row) => `${row.pc.toString(16)}  ${row.text}`).join('\n');
}

document.getElementById('compile').addEventListener('click', () => {
  try {
    showCompile(compile(source.value));
    output.textContent = 'Compiled to WAYNE-32.';
  } catch (err) {
    output.textContent = err.message;
  }
});

document.getElementById('example-graphics').addEventListener('click', () => {
  source.value = EXAMPLES.graphics;
});

document.getElementById('run').addEventListener('click', async () => {
  try {
    const result = compile(source.value);
    showCompile(result);
    const machine = await powerOn();
    machine.runUntilDesktop();
    machine.spawn(result.bytes);
    machine.run(40000);
    output.textContent = machine.consoleText() || machine.fault || 'Program finished with no console text.';
    regs.textContent = JSON.stringify(machine.cpu.inspect().registers);
    await persistMachine();
  } catch (err) {
    output.textContent = err.message;
  }
});

getMachine();

import { mountChrome } from './chrome.js';
import { compile, EXAMPLES, tokenize } from '../engine/batscript.js';
import { powerOn, shutdown, getMachine, bindMonitor, persistMachine, bindPowerControls, bindHardReset } from './runtime.js';

mountChrome('studio');
const root = document.getElementById('lab-root');
root.innerHTML = `
  <p class="kicker">WAYNE LABS</p>
  <h1>BATScript studio</h1>
  <p class="lede">BATScript compiles to WAYNE-32 machine code. The guest program runs on the virtual CPU and reaches the screen only through GOTHAM OS system calls. The <a href="/projects/batcomputer/language/">BATScript manual</a> documents the language. The <a href="/projects/batcomputer/os/">GOTHAM OS manual</a> documents the calls underneath it.</p>
  <div class="studio-grid">
    <section class="panel">
      <label for="source">Source</label>
      <textarea id="source" rows="16" spellcheck="false">${EXAMPLES.hello}</textarea>
      <pre id="highlight" class="trace highlight"></pre>
      <div class="board-toolbar">
        <button type="button" id="compile">Compile</button>
        <button type="button" id="run">Compile and run</button>
        <button type="button" class="shutdown-btn" id="shutdown" disabled>SHUTDOWN</button>
        <button type="button" class="reset-btn" id="hard-reset">HARD RESET</button>
        <button type="button" id="pause">Pause</button>
        <button type="button" id="step">Step</button>
        <button type="button" id="resume">Resume</button>
        <button type="button" id="example-graphics">Graphics example</button>
        <button type="button" id="example-fn">Function example</button>
      </div>
      <pre id="asm" class="trace"></pre>
    </section>
    <section class="panel">
      <h2>BATMONITOR</h2>
      <canvas id="monitor" class="monitor"></canvas>
      <h2>Instruction path</h2>
      <p id="path" class="muted">Compiled instructions enter RAM at 0x40000, then WAYNE-32 fetches them through BATBOARD.</p>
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
const highlight = document.getElementById('highlight');
bindMonitor(document.getElementById('monitor'));

function paint() {
  try {
    highlight.innerHTML = tokenize(source.value).filter((tok) => tok.type !== 'eof').map((tok) => {
      const cls = ['let', 'if', 'else', 'end', 'while', 'fn', 'return', 'print'].includes(tok.type) ? 'kw' : tok.type;
      return `<span class="tok-${cls}">${tok.value === '\n' ? '\n' : tok.value}</span>`;
    }).join(' ');
  } catch (err) {
    highlight.textContent = err.message;
  }
}

function showCompile(result) {
  asm.textContent = result.listing.map((row, i) => {
    const map = result.sourceMap?.[i];
    return `${row.pc.toString(16)}  ${row.text}    ; source ${map?.sourceLine ?? '?'}`;
  }).join('\n');
}

source.addEventListener('input', paint);
paint();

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
  paint();
});
document.getElementById('example-fn').addEventListener('click', () => {
  source.value = EXAMPLES.functions;
  paint();
});

document.getElementById('run').addEventListener('click', async () => {
  try {
    const result = compile(source.value);
    showCompile(result);
    const machine = await powerOn();
    const before = machine.state.console || '';
    await machine.spawn(result.bytes);
    const started = Date.now();
    while (Date.now() - started < 3000 && (machine.state.console || '') === before) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    output.textContent = machine.state.console || machine.state.fault || 'Program submitted to the simulation worker.';
    regs.textContent = JSON.stringify(machine.state.registers);
    document.getElementById('path').textContent = `Guest image loaded at 0x40000. PC ${ (machine.state.pc || 0).toString(16) } on WAYNE-32.`;
    await persistMachine();
  } catch (err) {
    output.textContent = err.message;
  }
});

document.getElementById('pause').addEventListener('click', async () => { await (await getMachine()).pause(); });
document.getElementById('step').addEventListener('click', async () => { await (await getMachine()).step(); });
document.getElementById('resume').addEventListener('click', async () => { await (await getMachine()).resume(); });
document.getElementById('shutdown').addEventListener('click', async () => {
  await shutdown();
  output.textContent = 'BATCOMPUTER is off.';
});
bindPowerControls({ offButton: document.getElementById('shutdown') });
bindHardReset(document.getElementById('hard-reset'), () => {
  output.textContent = 'BATCOMPUTER was hard reset. Local cache and BATVAULT files were cleared.';
});

getMachine();

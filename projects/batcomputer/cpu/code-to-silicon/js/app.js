import { mountChrome } from '../../shared/js/chrome.js';
import { hex } from '../../shared/js/format.js';
import { EXAMPLES, pipeline } from './engine.js';

mountChrome('code-to-silicon');

let stages = [];
let index = 0;

function show() {
  const stage = stages[index];
  document.getElementById('stage-name').textContent = stage ? `${index + 1} / ${stages.length} · ${stage.title}` : '';
  document.getElementById('stage-view').textContent = stage ? stage.body : 'Compile a program to inspect every stage.';
}

document.querySelectorAll('[data-ex]').forEach((btn) => {
  btn.addEventListener('click', () => { document.getElementById('source').value = EXAMPLES[btn.dataset.ex]; });
});

document.getElementById('compile').addEventListener('click', () => {
  const error = document.getElementById('error');
  error.textContent = '';
  try {
    const result = pipeline(document.getElementById('source').value);
    const last = result.executed.trace[result.executed.trace.length - 1];
    stages = [
      { title: 'Write code', body: document.getElementById('source').value },
      { title: 'Tokenisation', body: result.tokens.filter((t) => t.type !== 'eof').map((t) => `${t.type.padEnd(8)} ${t.value}`).join('\n') },
      { title: 'Syntax tree', body: JSON.stringify(result.ast, null, 2) },
      { title: 'Intermediate representation', body: result.ir.join('\n') },
      { title: 'Assembly', body: result.compiled.assembly },
      { title: 'Machine representation', body: result.machine.bytes.map((b, i) => `${hex(i)}: ${hex(b)}  ${b.toString(2).padStart(8, '0')}`).join('\n') },
      { title: 'CPU execution', body: result.executed.trace.slice(0, 40).map((snap) => `${snap.phase.padEnd(8)} PC=${snap.pc} IR=${hex(snap.ir)} A=${snap.a}  ${snap.explain}`).join('\n') },
      { title: 'Final result', body: `Interpreter output: ${result.interpreted.output.join(', ')}\nCPU output: ${result.executed.output.join(', ')}\nHalted with A=${last.a} after ${result.executed.cycles} micro-steps.` }
    ];
    index = 0;
    show();
  } catch (err) {
    error.textContent = err.message;
  }
});
document.getElementById('next').addEventListener('click', () => { index = Math.min(stages.length - 1, index + 1); show(); });
document.getElementById('prev').addEventListener('click', () => { index = Math.max(0, index - 1); show(); });

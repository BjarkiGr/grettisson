import { mountChrome } from '../../shared/js/chrome.js';
import { PARTS, createMachine, addPart, connect, validate, demonstrateAdd, alu } from './engine.js';

mountChrome('build-a-cpu');

let machine = createMachine();

document.getElementById('parts').innerHTML = Object.entries(PARTS).map(([id, part]) => `<button type="button" data-part="${id}">${part.name}</button>`).join('');
document.getElementById('parts').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-part]');
  if (!btn) return;
  addPart(machine, btn.dataset.part);
  refresh();
});

function options(select, values) {
  select.innerHTML = values.map((value) => `<option>${value}</option>`).join('');
}

function refresh() {
  const ids = machine.parts.map((part) => part.id);
  options(document.getElementById('from-part'), ids);
  options(document.getElementById('to-part'), ids);
  fillPorts();
  document.getElementById('machine').textContent = [
    ...machine.parts.map((part) => `${part.id}  ${PARTS[part.type].name}`),
    '',
    ...machine.wires.map((wire) => `${wire.from}.${wire.fromPort} → ${wire.to}.${wire.toPort}`)
  ].join('\n') || 'Place parts to begin.';
}

function fillPorts() {
  const from = machine.parts.find((part) => part.id === document.getElementById('from-part').value);
  const to = machine.parts.find((part) => part.id === document.getElementById('to-part').value);
  options(document.getElementById('from-port'), from ? PARTS[from.type].outs : []);
  options(document.getElementById('to-port'), to ? PARTS[to.type].ins : []);
}
document.getElementById('from-part').addEventListener('change', fillPorts);
document.getElementById('to-part').addEventListener('change', fillPorts);

document.getElementById('connect').addEventListener('click', () => {
  const result = connect(
    machine,
    document.getElementById('from-part').value,
    document.getElementById('from-port').value,
    document.getElementById('to-part').value,
    document.getElementById('to-port').value
  );
  const note = document.getElementById('wire-note');
  note.textContent = result.ok ? 'Wire accepted.' : result.reason;
  note.className = `feedback ${result.ok ? 'ok' : 'bad'}`;
  refresh();
});
document.getElementById('reset').addEventListener('click', () => { machine = createMachine(); refresh(); });

document.querySelectorAll('[data-ch]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = Number(btn.dataset.ch);
    const result = validate(machine, id);
    let extra = '';
    if (id === 1) extra = ` Demo: ${JSON.stringify(demonstrateAdd().ripple.total)}.`;
    if (id === 2 && result.ok) extra = ` ALU 5+3=${alu(5, 3, 'ADD').y}, 5-3=${alu(5, 3, 'SUB').y}.`;
    const note = document.getElementById('check-note');
    note.textContent = result.reason + extra;
    note.className = `feedback ${result.ok ? 'ok' : 'bad'}`;
  });
});
refresh();

import { mountChrome } from '../../shared/js/chrome.js';
import { createProcessor, compare, WORKLOADS } from './engine.js';

mountChrome('benchmark');
const KEY = 'cpu-benchmark-specs';

function form(id, spec) {
  document.getElementById(id).innerHTML = `
    <h2>${spec.name}</h2>
    <label>Name <input name="name" value="${spec.name}"></label>
    <label>Cores <input name="cores" type="number" value="${spec.cores}" min="1" max="64"></label>
    <label>GHz <input name="ghz" type="number" step="0.1" value="${spec.ghz}"></label>
    <label>Cache KB <input name="cacheKB" type="number" value="${spec.cacheKB}"></label>
    <label>Memory latency <input name="memLatency" type="number" value="${spec.memLatency}"></label>
    <label>Bandwidth <input name="bandwidth" type="number" value="${spec.bandwidth}"></label>
    <label>Parallel width <input name="parallel" type="number" value="${spec.parallel}"></label>
    <label>Power W <input name="powerW" type="number" value="${spec.powerW}"></label>
  `;
}

function read(id) {
  const data = Object.fromEntries(new FormData(document.getElementById(id)).entries());
  return createProcessor({
    name: data.name,
    cores: Number(data.cores),
    ghz: Number(data.ghz),
    cacheKB: Number(data.cacheKB),
    memLatency: Number(data.memLatency),
    bandwidth: Number(data.bandwidth),
    parallel: Number(data.parallel),
    powerW: Number(data.powerW)
  });
}

const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
form('spec-a', saved?.[0] || createProcessor({ name: 'Lean', cores: 2, ghz: 3.0, cacheKB: 256, parallel: 2, powerW: 35 }));
form('spec-b', saved?.[1] || createProcessor({ name: 'Wide', cores: 8, ghz: 3.6, cacheKB: 1024, parallel: 16, powerW: 95 }));
document.getElementById('workload').innerHTML = WORKLOADS.map((item) => `<option value="${item.id}">${item.name}</option>`).join('');

document.getElementById('run').addEventListener('click', () => {
  const rows = compare([read('spec-a'), read('spec-b')], document.getElementById('workload').value);
  document.getElementById('out').textContent = rows.map(({ proc, result }) =>
    `${proc.name}: cycles ${result.cycles}, time ${result.seconds.toExponential(3)} s, instructions ${result.instructions}, utilisation ${(result.utilisation * 100).toFixed(1)}%, mem ${result.mem}, hits ${result.hits}, misses ${result.misses}, energy ${result.energyJ.toExponential(3)} J\n${result.note}`
  ).join('\n\n');
});
document.getElementById('save').addEventListener('click', () => {
  localStorage.setItem(KEY, JSON.stringify([read('spec-a'), read('spec-b')]));
});

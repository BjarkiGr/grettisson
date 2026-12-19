import { mountChrome } from '../../shared/js/chrome.js';
import { createBus, EVENTS } from '../../shared/js/bus.js';
import { hex, bin } from '../../shared/js/format.js';
import { LEVELS, Cache, runPattern, sequential, scattered, repeated, followData, createRam, STORAGE_COMPARE } from './engine.js';

mountChrome('memory');
const bus = createBus();
const ram = createRam();

document.getElementById('levels').innerHTML = LEVELS.map((level) => `
  <article class="card"><span class="tag">${level.latency} model ticks</span><h3>${level.name}</h3><p>${level.note} Size: ${level.size}.</p></article>
`).join('');

document.getElementById('follow-run').addEventListener('click', () => {
  const where = document.getElementById('follow-where').value;
  const present = { reg: false, l1: false, l2: false, l3: false, ram: false, ssd: false };
  present[where] = true;
  const result = followData(Number(document.getElementById('follow-addr').value), present);
  result.path.forEach((step) => bus.emit(step.hit ? EVENTS.CACHE_HIT : EVENTS.CACHE_MISS, step));
  document.getElementById('follow-path').innerHTML = result.path.map((step, i) => `
    <div class="step ${i === result.path.length - 1 ? 'active' : ''}">
      <strong>${step.name}</strong> — ${step.hit ? 'hit, value returned' : 'miss, continue downward'}
    </div>
  `).join('');
  document.getElementById('follow-note').textContent = `Found in ${result.foundAt}. Educational latency total: ${result.latency} ticks. A miss is not an error; it means the next level must help.`;
});

function makeCache() {
  return new Cache({
    sets: Number(document.getElementById('cache-sets').value),
    ways: Number(document.getElementById('cache-ways').value),
    lineSize: Number(document.getElementById('cache-line').value),
    policy: document.getElementById('cache-policy').value
  });
}

document.getElementById('cache-run').addEventListener('click', () => {
  const cache = makeCache();
  const trace = runPattern(cache, repeated(sequential(12, 4), 2));
  const snap = cache.snapshot();
  document.getElementById('cache-stats').innerHTML = `Hits <strong>${snap.hits}</strong> · misses <strong>${snap.misses}</strong> · hit rate <strong>${(snap.hitRate * 100).toFixed(1)}%</strong>`;
  document.getElementById('cache-log').textContent = trace.map((row) => `${row.hit ? 'HIT ' : 'MISS'} addr ${row.addr} set ${row.set} tag ${row.tag}`).join('\n');
});

function locality(kind) {
  const cache = new Cache({ sets: 4, ways: 1, lineSize: 16, policy: 'LRU' });
  const addresses = kind === 'rand' ? scattered(32) : kind === 'repeat' ? repeated(sequential(8, 4), 4) : sequential(32, 4);
  runPattern(cache, addresses);
  const snap = cache.snapshot();
  document.getElementById('loc-note').textContent = `${kind} : ${snap.hits} hits, ${snap.misses} misses. Sequential and repeated access reuse cache lines. Scattered access jumps around and misses more often.`;
}
document.getElementById('loc-seq').addEventListener('click', () => locality('seq'));
document.getElementById('loc-rand').addEventListener('click', () => locality('rand'));
document.getElementById('loc-repeat').addEventListener('click', () => locality('repeat'));

function showRam(addr) {
  const value = ram[addr];
  document.getElementById('ram-view').textContent = `RAM[${addr}] = ${value} decimal · 0x${hex(value)} · ${bin(value)} binary`;
  document.getElementById('ram-grid').innerHTML = Array.from(ram.slice(0, 32), (v, i) => `<button type="button" class="bit ${i === addr ? 'high' : ''}" data-addr="${i}">${v}</button>`).join('');
}
document.getElementById('ram-write').addEventListener('click', () => {
  const addr = Number(document.getElementById('ram-addr').value) & 255;
  ram[addr] = Number(document.getElementById('ram-val').value) & 255;
  bus.emit(EVENTS.MEMORY_WRITTEN, { addr, value: ram[addr] });
  showRam(addr);
});
document.getElementById('ram-read').addEventListener('click', () => {
  const addr = Number(document.getElementById('ram-addr').value) & 255;
  bus.emit(EVENTS.MEMORY_READ, { addr, value: ram[addr] });
  showRam(addr);
});
document.getElementById('ram-grid').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-addr]');
  if (!btn) return;
  document.getElementById('ram-addr').value = btn.dataset.addr;
  showRam(Number(btn.dataset.addr));
});
showRam(16);

document.getElementById('storage').innerHTML = STORAGE_COMPARE.map((item) => `
  <article class="card"><h3>${item.name}</h3><p>${item.purpose}. Persistence: ${item.persistent}. ${item.latency}. Capacity: ${item.capacity}. Access: ${item.access}.</p></article>
`).join('');

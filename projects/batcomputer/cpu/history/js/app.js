import { mountChrome } from '../../shared/js/chrome.js';
import { ERAS } from './data.js';

mountChrome('history');

document.getElementById('eras').innerHTML = ERAS.map((era) => `<button type="button" data-era="${era.id}">${era.title}</button>`).join('');

function showEra(id) {
  const era = ERAS.find((item) => item.id === id) || ERAS[0];
  document.getElementById('list').innerHTML = era.items.map((item, i) => `
    <button type="button" class="card" data-item="${i}"><span class="tag amber">${item.year}</span><h3>${item.title}</h3><p>${item.machine}</p></button>
  `).join('');
  document.getElementById('list').onclick = (event) => {
    const btn = event.target.closest('[data-item]');
    if (!btn) return;
    const item = era.items[Number(btn.dataset.item)];
    document.getElementById('detail').innerHTML = `
      <p class="kicker">${item.year}</p>
      <h2>${item.title}</h2>
      <p><strong>People and organisations.</strong> ${item.people}</p>
      <p><strong>Representative machine.</strong> ${item.machine}</p>
      <p><strong>What changed.</strong> ${item.changed}</p>
      <p><strong>Why it mattered.</strong> ${item.mattered}</p>
      <p><strong>Technology.</strong> ${item.tech}</p>
    `;
  };
  document.querySelector('[data-item="0"]')?.click();
}

document.getElementById('eras').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-era]');
  if (btn) showEra(btn.dataset.era);
});
showEra(ERAS[0].id);

import { mountChrome } from '../../shared/js/chrome.js';
import { SCENARIOS, scenarioById } from './engine.js';

mountChrome('experiments');

let scene = SCENARIOS[0];
let step = 0;
let timer = 0;

document.getElementById('picks').innerHTML = SCENARIOS.map((item) => `<button type="button" data-id="${item.id}">${item.title}</button>`).join('');
document.getElementById('picks').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-id]');
  if (!btn) return;
  scene = scenarioById(btn.dataset.id);
  step = 0;
  render();
});

function render() {
  const current = scene.steps[step];
  document.getElementById('active').textContent = current ? `Active: ${current.parts.join(', ')}` : '';
  document.getElementById('timeline').innerHTML = scene.steps.map((item, i) => `
    <div class="step ${i === step ? 'active' : ''}"><strong>${item.title}</strong><p class="note">${item.detail}</p></div>
  `).join('');
}

document.getElementById('step').addEventListener('click', () => { step = Math.min(scene.steps.length - 1, step + 1); render(); });
document.getElementById('reset').addEventListener('click', () => { step = 0; clearInterval(timer); render(); });
document.getElementById('pause').addEventListener('click', () => clearInterval(timer));
document.getElementById('play').addEventListener('click', () => {
  clearInterval(timer);
  timer = setInterval(() => {
    if (step >= scene.steps.length - 1) clearInterval(timer);
    else { step += 1; render(); }
  }, 900);
});
render();

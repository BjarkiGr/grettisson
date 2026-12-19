import { mountChrome } from '../../shared/js/chrome.js';
import { STAGES, SCALES, transistorState } from './engine.js';

mountChrome('silicon');

const stages = document.getElementById('stages');
stages.innerHTML = STAGES.map((stage) => `<button type="button" data-stage="${stage.id}">${stage.title}</button>`).join('');
const canvas = document.getElementById('stage-view');
const ctx = canvas.getContext('2d');

function drawStage(id) {
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#7ad7f0';
  ctx.fillStyle = '#1a1e26';
  if (id === 'crystal' || id === 'purify') {
    ctx.beginPath(); ctx.ellipse(320, 150, 40, 90, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (id === 'wafer' || id === 'dice' || id === 'inspect') {
    ctx.beginPath(); ctx.arc(320, 140, 90, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(230, 140 + i * 24); ctx.lineTo(410, 140 + i * 24); ctx.stroke(); }
  } else if (id === 'package') {
    ctx.fillRect(220, 80, 200, 120); ctx.strokeRect(220, 80, 200, 120);
    ctx.fillStyle = '#7ad7f0'; ctx.fillRect(280, 110, 80, 60);
  } else {
    ctx.fillRect(80, 70, 480, 140); ctx.strokeRect(80, 70, 480, 140);
    ctx.fillStyle = '#ffb020';
    for (let i = 0; i < 8; i++) ctx.fillRect(110 + i * 55, 110, 28, 60);
  }
}

stages.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-stage]');
  if (!btn) return;
  const stage = STAGES.find((item) => item.id === btn.dataset.stage);
  document.getElementById('stage-title').textContent = stage.title;
  document.getElementById('stage-blurb').textContent = stage.blurb;
  drawStage(stage.id);
});
document.querySelector('[data-stage="purify"]').click();

let gate = 0;
let nmos = true;
function showTransistor() {
  const state = transistorState(gate, nmos);
  document.getElementById('gate-toggle').textContent = `Gate = ${gate}`;
  document.getElementById('kind-toggle').textContent = state.kind;
  document.getElementById('trans-note').textContent = `${state.explain} The transistor is ${state.on ? 'on' : 'off'}.`;
}
document.getElementById('gate-toggle').addEventListener('click', () => { gate ^= 1; showTransistor(); });
document.getElementById('kind-toggle').addEventListener('click', () => { nmos = !nmos; showTransistor(); });
showTransistor();

const max = Math.max(...SCALES.map((item) => item.metres));
document.getElementById('scales').innerHTML = SCALES.map((item) => {
  const width = Math.max(2, Math.log10(item.metres / 1e-9) / Math.log10(max / 1e-9) * 100);
  return `<div><strong>${item.name}</strong> · ${item.metres} m<div style="height:10px;width:${width}%;background:#7ad7f0;border-radius:99px;margin:0.3rem 0;"></div><p class="note">${item.note}</p></div>`;
}).join('');

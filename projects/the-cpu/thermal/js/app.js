import { mountChrome } from '../../shared/js/chrome.js';
import { createThermal, stepThermal, snapshot } from './engine.js';

mountChrome('thermal');

let state = createThermal();
let playing = false;
let timer = 0;
const canvas = document.getElementById('die');
const ctx = canvas.getContext('2d');

function readControls() {
  state.load = Number(document.getElementById('load').value) / 100;
  state.voltage = Number(document.getElementById('volt').value) / 100;
  state.frequency = Number(document.getElementById('freq').value) / 10;
  state.cooler = document.getElementById('cooler').value;
  state.threshold = Number(document.getElementById('thresh').value);
}

function color(temp) {
  const t = Math.max(0, Math.min(1, (temp - 28) / 80));
  const r = Math.round(40 + t * 215);
  const g = Math.round(180 - t * 120);
  const b = Math.round(220 - t * 180);
  return `rgb(${r},${g},${b})`;
}

function draw(snap) {
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const local = snap.temperature + state.load * ((x + y) % 3) * 1.4;
      ctx.fillStyle = color(local);
      ctx.fillRect(40 + x * 140, 30 + y * 80, 120, 64);
    }
  }
  document.getElementById('telem').innerHTML = `Load <strong>${Math.round(snap.load * 100)}%</strong> · clock <strong>${snap.frequency.toFixed(2)} GHz</strong> · voltage <strong>${snap.voltage.toFixed(2)} V</strong> · power <strong>${snap.power.toFixed(1)}</strong> model units · temperature <strong>${snap.temperature.toFixed(1)} °C</strong>${snap.throttled ? ' · throttling' : ''}`;
}

function tick() {
  readControls();
  draw(stepThermal(state));
}

document.getElementById('play').addEventListener('click', () => {
  playing = true;
  clearInterval(timer);
  timer = setInterval(tick, 200);
});
document.getElementById('pause').addEventListener('click', () => { playing = false; clearInterval(timer); });
document.getElementById('step').addEventListener('click', tick);
document.getElementById('reset').addEventListener('click', () => {
  playing = false;
  clearInterval(timer);
  state = createThermal();
  readControls();
  draw(snapshot(state));
});
['load', 'volt', 'freq', 'cooler', 'thresh'].forEach((id) => {
  document.getElementById(id).addEventListener('input', () => { readControls(); draw(snapshot(state)); });
});
draw(snapshot(state));

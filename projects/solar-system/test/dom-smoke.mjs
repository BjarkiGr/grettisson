// Smoke test for the Solar System page: that every element the
// app reaches for exists in the HTML, that the GOTHAM theme and
// the accessibility rules are honoured, and that the panel
// renderers produce sane markup when run against a stub DOM.
// Run: node projects/solar-system/test/dom-smoke.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BODIES, bodyById } from '../src/bodies.js';
import { dateToJD } from '../src/astro.js';
import {
  esc, formatDate, formatSpeed, renderBodyList, renderInfo,
  renderEvents, drawRetroPlot, illuminationFraction
} from '../src/ui.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(dir, 'index.html'), 'utf8');
const mainJs = readFileSync(path.join(dir, 'src', 'main.js'), 'utf8');
const css = readFileSync(path.join(dir, 'styles', 'main.css'), 'utf8');
const globalCss = readFileSync(path.join(dir, '..', '..', 'styles', 'stylesheet.css'), 'utf8');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

// 1. Wiring: every id main.js asks the document for exists.
const ids = new Set([
  ...[...mainJs.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]),
  ...[...mainJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1])
]);
// Plus the bulk lookup list inside init().
const bulk = mainJs.match(/for \(const id of \[([\s\S]*?)\]\)/);
if (bulk) {
  for (const m of bulk[1].matchAll(/'([^']+)'/g)) ids.add(m[1]);
}
check('main.js references some ids', ids.size > 10);
for (const id of ids) {
  check(`#${id} exists in index.html`, html.includes(`id="${id}"`));
}

// 2. Stylesheets and module script.
check('global stylesheet linked', html.includes('/styles/stylesheet.css'));
check('project stylesheet linked', html.includes('/projects/solar-system/styles/main.css'));
check('module script linked', html.includes('type="module"'));
check('global stylesheet loads before the project one',
  html.indexOf('/styles/stylesheet.css') < html.indexOf('/projects/solar-system/styles/main.css'));
check('noscript fallback present', html.includes('<noscript>'));
check('theme-color set', html.includes('theme-color'));
check('viewport meta present', html.includes('viewport'));

// 3. GOTHAM theme tokens are actually used.
for (const token of ['--bg-void', '--amber', '--cyan', '--font-display', '--font-mono', '--text']) {
  check(`css uses ${token}`, css.includes(`var(${token}`));
}
check('global stylesheet defines the tokens',
  ['--bg-void', '--amber', '--cyan', '--font-display', '--font-mono'].every((t) => globalCss.includes(`${t}:`)));

// 4. Accessibility.
check('prefers-reduced-motion handled in css', css.includes('prefers-reduced-motion'));
check('focus-visible styling present', css.includes('focus-visible'));
check('reduced motion also stops the animation in JS',
  mainJs.includes('prefers-reduced-motion'));
check('canvas has an accessible label', html.includes('aria-label="Solar system view"'));
check('retro plot has a role and label',
  html.includes('role="img"') && html.includes('aria-label="Apparent path'));
check('body list is a list', html.includes('role="list"'));
check('toggles are a group', html.includes('role="group"'));
check('live regions declared', html.includes('aria-live="polite"'));
check('dialog is labelled', html.includes('aria-labelledby="help-title"'));
check('every button has a type',
  ![...html.matchAll(/<button\b[^>]*>/g)].some((m) => !m[0].includes('type=')));

// 5. No secrets, no network calls, no framework imports.
check('no hardcoded keys', !/apiKey|api[_-]?key|secret|password/i.test(mainJs + html));
check('no fetch or XHR', !/fetch\(|XMLHttpRequest/.test(mainJs));
check('no CDN scripts', !/<script[^>]+src="https?:/.test(html));

// 6. esc() really escapes.
check('esc escapes ampersands', esc('a&b') === 'a&amp;b');
check('esc escapes angle brackets', esc('<b>') === '&lt;b&gt;');
check('esc escapes quotes', esc('"\'') === '&quot;&#39;');
check('esc leaves plain text alone', esc('Jupiter') === 'Jupiter');

// 7. Formatting.
check('formatSpeed renders real time', formatSpeed(1 / 86400) === 'real time');
check('formatSpeed renders days', formatSpeed(10) === '10.0 days/sec');
check('formatSpeed renders years', formatSpeed(365.25) === '1.0 years/sec');
check('formatSpeed marks negatives', formatSpeed(-10).startsWith('-'));
check('formatDate renders a date',
  /^\d+ \w{3} \d{4}, \d{2}:\d{2} UT$/.test(formatDate(dateToJD(new Date('2024-01-01T00:00:00Z')))));

// 8. Stub DOM, then render every panel into it.
// The context is created once and cached, so the call counts
// survive across getContext() calls.
function makeCtx() {
  const calls = { fillText: 0, stroke: 0, fill: 0, arc: 0 };
  const ctx = {
    calls,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
    textAlign: '', textBaseline: '', lineJoin: '', globalAlpha: 1,
    shadowColor: '', shadowBlur: 0
  };
  for (const m of ['clearRect', 'fillRect', 'beginPath', 'moveTo', 'lineTo',
    'closePath', 'save', 'restore', 'setTransform']) {
    ctx[m] = () => {};
  }
  ctx.stroke = () => { calls.stroke++; };
  ctx.fill = () => { calls.fill++; };
  ctx.arc = () => { calls.arc++; };
  ctx.fillText = () => { calls.fillText++; };
  ctx.createRadialGradient = () => ({ addColorStop: () => {} });
  return ctx;
}

function makeEl() {
  const ctx = makeCtx();
  return {
    ctx,
    innerHTML: '', textContent: '', value: '', width: 300, height: 190,
    listeners: {},
    addEventListener(t, fn) { this.listeners[t] = fn; },
    setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; },
    getContext: () => ctx
  };
}

const jd = dateToJD(new Date('2024-06-21T00:00:00Z'));
const earthEl = bodyById('earth').el;

const listEl = makeEl();
renderBodyList(listEl, 'mars', BODIES);
check('body list renders every body',
  (listEl.innerHTML.match(/class="body-row"/g) || []).length === BODIES.length);
check('body list marks the selection',
  listEl.innerHTML.includes('data-body="mars" aria-pressed="true"'));
check('body list does not mark others',
  !listEl.innerHTML.includes('data-body="earth" aria-pressed="true"'));

const infoEl = makeEl();
renderInfo(infoEl, bodyById('saturn'), jd, earthEl);
check('info panel names the body', infoEl.innerHTML.includes('Saturn'));
check('info panel shows live distance', /From Earth<\/dt><dd>[\d.]+ AU/.test(infoEl.innerHTML));
check('info panel shows illumination', infoEl.innerHTML.includes('Illuminated'));
check('info panel shows the blurb', infoEl.innerHTML.includes('ringed jewel'));

const sunEl = makeEl();
renderInfo(sunEl, bodyById('sun'), jd, earthEl);
check('info panel handles the Sun', sunEl.innerHTML.includes('G2V'));

const emptyEl = makeEl();
renderInfo(emptyEl, null, jd, earthEl);
check('info panel handles no selection', emptyEl.innerHTML.includes('Select a body'));

const evEl = makeEl();
renderEvents(evEl, [
  { label: 'Jupiter + Saturn', jd: dateToJD(new Date('2020-12-22T00:00:00Z')), sep: 0.1 },
  { label: 'Mars at opposition', jd: dateToJD(new Date('2030-01-16T00:00:00Z')), dist: 0.6 }
], jd);
check('events render', (evEl.innerHTML.match(/<div class="event/g) || []).length === 2);
check('past events are marked', evEl.innerHTML.includes('event past'));
check('future events are not', (evEl.innerHTML.match(/<div class="event">/g) || []).length === 1);
check('conjunction shows separation', evEl.innerHTML.includes('0.10° apart'));
check('opposition shows distance', evEl.innerHTML.includes('0.60 AU from Earth'));

const emptyEvents = makeEl();
renderEvents(emptyEvents, [], jd);
check('empty event list renders a message', emptyEvents.innerHTML.includes('Nothing within range'));

// 9. The retrograde plot draws something for a planet, and a
//    placeholder for the Sun.
const retroCanvas = makeEl();
const loops = drawRetroPlot(retroCanvas, bodyById('mars'), jd, earthEl);
check('retro plot draws for Mars', retroCanvas.ctx.calls.stroke > 0);
check(`retro plot finds Mars retrograde loops (got ${loops})`, loops >= 1);

const sunCanvas = makeEl();
const sunLoops = drawRetroPlot(sunCanvas, bodyById('sun'), jd, earthEl);
check('retro plot handles the Sun', sunLoops === 0);
check('retro plot draws a placeholder for the Sun', sunCanvas.ctx.calls.fillText > 0);

const noneCanvas = makeEl();
check('retro plot handles no selection', drawRetroPlot(noneCanvas, null, jd, earthEl) === 0);

// 10. Illumination. Earth is skipped: Earth seen from Earth is a
//     zero vector, so its phase is undefined.
//
// Inner planets run the whole cycle from new to full, because
// they pass between us and the Sun. Outer planets never do, so
// they stay mostly lit all the way round.
const phaseRange = (id) => {
  const pl = bodyById(id);
  let min = Infinity, max = -Infinity;
  for (let d = 0; d < 800; d += 3) {
    const f = illuminationFraction(jd + d, pl.el, earthEl);
    min = Math.min(min, f);
    max = Math.max(max, f);
  }
  return { min, max };
};

for (const id of ['mercury', 'venus', 'mars', 'jupiter', 'saturn',
  'uranus', 'neptune', 'pluto']) {
  const { min, max } = phaseRange(id);
  check(`${id}: illumination stays in [0, 1]`, min >= 0 && max <= 1);
  check(`${id}: reaches full illumination`, max > 0.99);
}

const venus = phaseRange('venus');
const mars = phaseRange('mars');
check(`Venus, an inner planet, reaches new phase (got ${venus.min.toFixed(3)})`, venus.min < 0.05);
check(`Mars, an outer planet, never goes new (got ${mars.min.toFixed(3)})`, mars.min > 0.8);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
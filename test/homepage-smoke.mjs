// Smoke test for the GOTHAM homepage: registry shape, wiring, theme
// tokens and a stub-DOM render simulation of script.js.
// Run: node test/homepage-smoke.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataJs = readFileSync(path.join(dir, 'projects-data.js'), 'utf8');
const js = readFileSync(path.join(dir, 'script.js'), 'utf8');
const html = readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = readFileSync(path.join(dir, 'styles', 'stylesheet.css'), 'utf8');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

// 1. Registry parses and every entry has the required shape.
let projects = [];
try {
  projects = new Function(dataJs + '\nreturn PROJECTS;')();
  check('projects-data.js parses to a non-empty array', Array.isArray(projects) && projects.length > 0);
} catch (e) {
  check(`projects-data.js parses (${e.message})`, false);
}

const VALID_STATUS = ['live', 'wip', 'planned'];
const seenIds = new Set();
for (const p of projects) {
  const label = p.id || '(no id)';
  check(`${label}: required fields`, typeof p.title === 'string' && typeof p.icon === 'string' && typeof p.blurb === 'string' && typeof p.url === 'string');
  check(`${label}: unique id`, !seenIds.has(p.id));
  seenIds.add(p.id);
  check(`${label}: valid status`, VALID_STATUS.includes(p.status));
  check(`${label}: non-empty tags`, Array.isArray(p.tags) && p.tags.length > 0);
  check(`${label}: url under /projects/`, p.url.startsWith('/projects/'));
  check(`${label}: project folder exists`, existsSync(path.join(dir, 'projects', p.url.split('/')[2])));
}

// 2. Every listed projects/ folder is represented in the registry.
// projects/the-cpu remains only as legacy redirect stubs after the BATCOMPUTER move.
// Hidden folders stay on disk but are omitted from the homepage grid.
const REDIRECT_ONLY = new Set(['the-cpu']);
const HIDDEN_FROM_HOME = new Set(['fibonacci', 'todolist', 'katrin', 'stickynotes']);
const folders = readdirSync(path.join(dir, 'projects'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name);
for (const f of folders) {
  if (REDIRECT_ONLY.has(f) || HIDDEN_FROM_HOME.has(f)) {
    check(`unlisted folder projects/${f} stays off the homepage`, !projects.some((p) => p.url.split('/')[2] === f));
    check(`unlisted folder projects/${f} still exists`, existsSync(path.join(dir, 'projects', f)));
    continue;
  }
  check(`registry covers projects/${f}`, projects.some((p) => p.url.split('/')[2] === f));
}

// 3. script.js: syntax + no hardcoded keys (the old weather widget leaked one).
try {
  new Function(js);
  check('script.js syntax', true);
} catch (e) {
  check(`script.js syntax (${e.message})`, false);
}
check('no hardcoded keys in script.js', !/apiKey|api[_-]?key|weatherapi|ipify/i.test(js));
check('no hardcoded keys in projects-data.js', !/apiKey|api[_-]?key|weatherapi|ipify/i.test(dataJs));

// 4. Wiring: every getElementById id in script.js exists in index.html.
const domIds = [...new Set([...js.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]))];
for (const id of domIds) {
  check(`#${id} in index.html`, html.includes(`id="${id}"`));
}
check('projects-data.js loads before script.js', html.indexOf('projects-data.js') !== -1 && html.indexOf('projects-data.js') < html.indexOf('src="/script.js"'));
check('stylesheet linked', html.includes('/styles/stylesheet.css'));
check('noscript fallback present', html.includes('<noscript>'));

// 5. Theme tokens (the universal GOTHAM palette) + accessibility.
for (const token of ['--bg-void', '--amber', '--cyan', '--font-display', '--font-mono']) {
  check(`token ${token} defined`, css.includes(`${token}:`));
}
check('prefers-reduced-motion respected', css.includes('prefers-reduced-motion'));
check('focus-visible styling present', css.includes('focus-visible'));

// 6. Render simulation: run script.js against a stub DOM.
function makeEl() {
  return {
    innerHTML: '',
    textContent: '',
    value: '',
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    setAttribute() {},
    querySelectorAll() { return []; },
    classList: { toggle: () => true },
    dataset: {},
    closest: () => null
  };
}
const els = {
  'project-grid': makeEl(),
  'project-search': makeEl(),
  'tag-filters': makeEl(),
  'status-filters': makeEl(),
  'result-count': makeEl()
};
const docStub = { getElementById: (id) => els[id] || null };
const cardCount = () => (els['project-grid'].innerHTML.match(/class="project-card/g) || []).length;

try {
  new Function('document', 'PROJECTS', js)(docStub, projects);
  check('render: every project drawn', cardCount() === projects.length);
  check('render: result count', els['result-count'].textContent === `${projects.length} / ${projects.length} projects`);
  check('render: featured pinned first', els['project-grid'].innerHTML.trim().startsWith('<article class="project-card featured"'));
  check('render: tag chips built', els['tag-filters'].innerHTML.includes('data-tag="game"'));
  check('render: status chips built', els['status-filters'].innerHTML.includes('data-status="live"'));

  // Search narrows the grid.
  els['project-search'].value = 'coffee';
  els['project-search'].listeners['input']();
  check('search "coffee" → 1 card', cardCount() === 1);
  check('search updates count', els['result-count'].textContent === `1 / ${projects.length} projects`);

  // Tag filter narrows the grid.
  els['project-search'].value = '';
  els['project-search'].listeners['input']();
  els['tag-filters'].listeners['click']({ target: { closest: () => ({ dataset: { tag: 'game' } }) } });
  const gameCount = projects.filter((p) => p.tags.includes('game')).length;
  check(`tag "game" → ${gameCount} cards`, cardCount() === gameCount);

  // Empty state when nothing matches.
  els['project-search'].value = 'zzz-no-match';
  els['project-search'].listeners['input']();
  check('empty state shown', els['project-grid'].innerHTML.includes('empty-state'));

  // Expand button toggles the card.
  els['project-search'].value = '';
  els['project-search'].listeners['input']();
  els['tag-filters'].listeners['click']({ target: { closest: () => ({ dataset: { tag: 'all' } }) } });
  const cardStub = { classList: { toggle: () => true } };
  const btnStub = { setAttribute: () => {}, textContent: '', closest: (sel) => (sel === '.project-card' ? cardStub : null) };
  els['project-grid'].listeners['click']({ target: { closest: (sel) => (sel === '.card-expand' ? btnStub : null) } });
  check('expand: button flips to "less"', btnStub.textContent === 'less');
} catch (e) {
  check(`render simulation (${e.message})`, false);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
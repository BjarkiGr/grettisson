// BATCOMPUTER Milestone 1 smoke test: hub routes, CPU migration, legacy redirects.
// Run: node test/batcomputer-smoke.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

function read(rel) {
  return readFileSync(path.join(dir, rel), 'utf8');
}

const hubRoutes = [
  'projects/batcomputer/index.html',
  'projects/batcomputer/guide/index.html',
  'projects/batcomputer/history/index.html',
  'projects/batcomputer/components/index.html',
  'projects/batcomputer/architecture/index.html',
  'projects/batcomputer/hardware/index.html',
  'projects/batcomputer/cpu/index.html',
  'projects/batcomputer/cpu/modern/index.html',
  'projects/batcomputer/cpu/oracle/index.html',
  'projects/batcomputer/cpu/8-bit/index.html',
  'projects/batcomputer/cpu/kids/index.html',
  'projects/batcomputer/cpu/museum/index.html',
  'projects/batcomputer/gpu/index.html',
  'projects/batcomputer/memory/index.html',
  'projects/batcomputer/motherboard/index.html',
  'projects/batcomputer/storage/index.html',
  'projects/batcomputer/display/index.html',
  'projects/batcomputer/audio/index.html',
  'projects/batcomputer/network/index.html',
  'projects/batcomputer/logic/index.html',
  'projects/batcomputer/silicon/index.html',
  'projects/batcomputer/thermal/index.html',
  'projects/batcomputer/os/index.html',
  'projects/batcomputer/language/index.html',
  'projects/batcomputer/monitor/index.html',
  'projects/batcomputer/studio/index.html',
  'projects/batcomputer/simulator/index.html',
  'projects/batcomputer/debugger/index.html',
  'projects/batcomputer/performance/index.html',
  'projects/batcomputer/component/index.html',
  'projects/batcomputer/cpu-lab/index.html'
];

for (const rel of hubRoutes) {
  check(`route file ${rel}`, existsSync(path.join(dir, rel)));
}

const cpuLabs = [
  'logic-gates', 'gpu', 'memory', 'computer', 'silicon', 'thermal',
  'build-a-cpu', 'code-to-silicon', 'history', 'academy', 'benchmark', 'experiments'
];
for (const lab of cpuLabs) {
  check(`cpu museum lab ${lab}`, existsSync(path.join(dir, 'projects/batcomputer/cpu', lab, 'index.html')));
}

const redirects = [
  ['projects/the-cpu/index.html', '/projects/batcomputer/cpu/'],
  ['projects/the-cpu/8-bit/index.html', '/projects/batcomputer/cpu/8-bit/'],
  ['projects/the-cpu/oracle/index.html', '/projects/batcomputer/cpu/oracle/'],
  ['projects/the-cpu/kids/index.html', '/projects/batcomputer/cpu/kids/'],
  ['projects/the-cpu/museum/index.html', '/projects/batcomputer/cpu/museum/'],
  ...cpuLabs.map((lab) => [`projects/the-cpu/${lab}/index.html`, `/projects/batcomputer/cpu/${lab}/`])
];

for (const [rel, target] of redirects) {
  const file = path.join(dir, rel);
  check(`legacy stub ${rel}`, existsSync(file));
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  check(`legacy ${rel} points to ${target}`, html.includes(target) && html.includes('location.replace'));
}

const hub = read('projects/batcomputer/index.html');
check('hub names BATCOMPUTER', hub.includes('BATCOMPUTER'));
check('hub shows the site version', hub.includes('v1.6.3') && read('projects/batcomputer/js/version.js').includes("VERSION = '1.6.3'"));
check('version history lists the first numbered release', read('projects/batcomputer/js/version.js').includes("version: '1.4.0'") && read('projects/batcomputer/history/index.html').includes('Version history'));
check('chrome links the version badge to history', read('projects/batcomputer/js/chrome.js').includes('/projects/batcomputer/history/'));
check('shared chrome publishes the site version', read('projects/batcomputer/js/chrome.js').includes('VERSION_LABEL'));
check('hub has POWER ON', hub.includes('POWER ON BATCOMPUTER'));
check('hub has SHUTDOWN', hub.includes('id="power-off"') && hub.includes('SHUTDOWN'));
check('hub has HARD RESET', hub.includes('id="hard-reset"') && hub.includes('HARD RESET'));
check('hard reset clears the local cache', read('projects/batcomputer/engine/persist.js').includes('clearState') && read('projects/batcomputer/engine/worker.js').includes('HARD_RESET'));
check('page load can reboot from the saved disk', read('projects/batcomputer/js/client.js').includes("loadState('session')") && read('projects/batcomputer/js/client.js').includes('CMD.POWER_ON'));
check('hub has selectable CPU', hub.includes('data-component="cpu"'));
check('hub has selectable cooling', hub.includes('data-component="cooling"'));
check('hub has signal filters', hub.includes('data-filter="address"'));
check('functional status exists', existsSync(path.join(dir, 'projects/batcomputer/BUILD_STATUS.md')));
check('hub still requires POWER ON', hub.includes('POWER ON BATCOMPUTER'));
check('hub loads the machine runtime from the power panel', hub.includes('id="monitor"'));
check('hub links the user guide', hub.includes('/projects/batcomputer/guide/'));
check('hub links component visuals', hub.includes('/projects/batcomputer/components/'));
check('guide explains POWER ON', read('projects/batcomputer/guide/index.html').includes('POWER ON BATCOMPUTER'));

const catalog = read('projects/batcomputer/cpu/shared/js/catalog.js');
check('cpu catalog uses new prefix', catalog.includes('/projects/batcomputer/cpu/') && !catalog.includes('/projects/the-cpu/'));

const academy = read('projects/batcomputer/cpu/academy/js/data.js');
check('academy links migrated', academy.includes('/projects/batcomputer/cpu/') && !academy.includes('/projects/the-cpu/'));

const registry = read('projects-data.js');
check('homepage card points at batcomputer', registry.includes("url: '/projects/batcomputer/'") && registry.includes("id: 'batcomputer'"));
check('homepage noscript points at batcomputer', read('index.html').includes('/projects/batcomputer/'));

const leftoverCpuApp = existsSync(path.join(dir, 'projects/the-cpu/source/main.ts'));
check('old CPU source tree is not left in the-cpu', !leftoverCpuApp);

const batFiles = [];
function walk(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(html|js|css)$/.test(entry.name)) batFiles.push(full);
  }
}
walk(path.join(dir, 'projects/batcomputer'));
const stale = batFiles.filter((file) => readFileSync(file, 'utf8').includes('/projects/the-cpu/'));
check('migrated BATCOMPUTER files do not keep old CPU hrefs', stale.length === 0);

console.log(failures === 0 ? '\nBATCOMPUTER smoke checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

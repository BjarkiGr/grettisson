import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cpuRoot = path.join(repo, 'projects/batcomputer/cpu');
const required = [
  'index.html',
  'source/main.ts',
  '8-bit/js/sim.js',
  'oracle/js/main.js',
  'kids/js/app.js',
  'museum/index.html',
  'shared/js/catalog.js',
  'gpu/js/engine.js'
];

for (const rel of required) {
  if (!existsSync(path.join(cpuRoot, rel))) {
    console.error('missing migrated file', rel);
    process.exit(1);
  }
}

const legacy = path.join(repo, 'projects/the-cpu');
rmSync(legacy, { recursive: true, force: true });

const routes = [
  ['', '/projects/batcomputer/cpu/'],
  ['8-bit', '/projects/batcomputer/cpu/8-bit/'],
  ['oracle', '/projects/batcomputer/cpu/oracle/'],
  ['kids', '/projects/batcomputer/cpu/kids/'],
  ['museum', '/projects/batcomputer/cpu/museum/'],
  ['logic-gates', '/projects/batcomputer/cpu/logic-gates/'],
  ['gpu', '/projects/batcomputer/cpu/gpu/'],
  ['memory', '/projects/batcomputer/cpu/memory/'],
  ['computer', '/projects/batcomputer/cpu/computer/'],
  ['silicon', '/projects/batcomputer/cpu/silicon/'],
  ['thermal', '/projects/batcomputer/cpu/thermal/'],
  ['build-a-cpu', '/projects/batcomputer/cpu/build-a-cpu/'],
  ['code-to-silicon', '/projects/batcomputer/cpu/code-to-silicon/'],
  ['history', '/projects/batcomputer/cpu/history/'],
  ['academy', '/projects/batcomputer/cpu/academy/'],
  ['benchmark', '/projects/batcomputer/cpu/benchmark/'],
  ['experiments', '/projects/batcomputer/cpu/experiments/']
];

function stub(target) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Moved — BATCOMPUTER CPU</title>
  <link rel="canonical" href="${target}">
  <meta http-equiv="refresh" content="0; url=${target}">
  <script>location.replace('${target}' + location.search + location.hash);</script>
</head>
<body>
  <p>This CPU page moved to <a href="${target}">${target}</a>.</p>
</body>
</html>
`;
}

for (const [folder, target] of routes) {
  const dir = folder ? path.join(legacy, folder) : legacy;
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), stub(target));
}

writeFileSync(
  path.join(legacy, 'README.md'),
  '# Legacy CPU URLs\n\nThese pages redirect to the BATCOMPUTER CPU sub-project at `/projects/batcomputer/cpu/`.\n'
);

console.log('legacy stubs', routes.length);
console.log('the-cpu entries', readdirSync(legacy).join(', '));

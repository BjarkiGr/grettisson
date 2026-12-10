// Smoke test for the GOTHAM chess upgrade: vendored rules engine,
// evaluation sanity, search behaviour, wiring and theme.
// Run: node projects/chessbot/test/smoke.mjs
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess, validateFen } from '../vendor/chess.js';
import { LEVELS, search, evaluate } from '../engine.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = readFileSync(path.join(dir, 'script.js'), 'utf8');
const html = readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = readFileSync(path.join(dir, 'style.css'), 'utf8');
const workerSrc = readFileSync(path.join(dir, 'engine-worker.js'), 'utf8');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

// 1. Vendored chess.js integrity.
check('vendor/chess.js exists', existsSync(path.join(dir, 'vendor', 'chess.js')));
check('perft(1) === 20', new Chess().perft(1) === 20);
check('perft(3) === 8902', new Chess().perft(3) === 8902);
check('validateFen exported', typeof validateFen === 'function');

// 2. Levels config.
check('5 levels defined', Object.keys(LEVELS).length === 5);
for (const [id, lvl] of Object.entries(LEVELS)) {
  check(`level ${id}: shape`,
    lvl.depth >= 1 && lvl.timeMs > 0 &&
    typeof lvl.quiescence === 'boolean' && typeof lvl.window === 'number');
}

// 3. Evaluation sanity.
check('start position evaluates to 0', evaluate(new Chess()) === 0);
check('up a queen > +700',
  evaluate(new Chess('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1')) > 700);
// Mirror symmetry: white K+R vs black K+R (colours swapped) → eval(A) = -eval(B).
const evalA = evaluate(new Chess('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'));
const evalB = evaluate(new Chess('r3k3/8/8/8/8/8/8/4K3 b - - 0 1'));
check('mirror positions cancel', Math.abs(evalA + evalB) <= 1);

// 4. Search returns a legal move at every level.
const startFen = new Chess().fen();
for (const id of Object.keys(LEVELS)) {
  const result = search(startFen, id);
  check(`level ${id}: returns a move`, result !== null && typeof result.from === 'string');
  const g = new Chess(startFen);
  let legal = true;
  try { g.move({ from: result.from, to: result.to, promotion: result.promotion }); }
  catch { legal = false; }
  check(`level ${id}: move is legal`, legal);
}

// 5. Tactics: mate in 1 and a hanging queen.
const mate = search('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'detective');
check('finds mate in 1 (Ra8#)', mate && mate.from === 'a1' && mate.to === 'a8');
const hang = search('4k3/8/8/R2q4/8/8/8/4K3 w - - 0 1', 'watch');
check('captures hanging queen (Rxd5)', hang && hang.from === 'a5' && hang.to === 'd5');

// 6. Time budget respected at the top level.
const t0 = Date.now();
search(startFen, 'darkknight');
const elapsed = Date.now() - t0;
check(`darkknight within budget+margin (${elapsed}ms)`,
  elapsed < LEVELS.darkknight.timeMs + 2000);

// 7. Wiring: every getElementById id in script.js exists in index.html.
const domIds = [...new Set([...js.matchAll(/getElementById\('([^']+)'\)/g)].map(m => m[1]))];
for (const id of domIds) {
  check(`#${id} in index.html`, html.includes(`id="${id}"`));
}
check('global stylesheet linked', html.includes('/styles/stylesheet.css'));
check('chess stylesheet linked', html.includes('/projects/chessbot/style.css'));
check('module script linked', html.includes('type="module"'));
check('worker imports engine', workerSrc.includes('./engine.js'));
check('script imports chess vendor', js.includes('./vendor/chess.js'));
check('no hardcoded keys', !/apiKey|api[_-]?key/i.test(js));

// 8. Level chips match the engine levels.
const chipLevels = [...html.matchAll(/data-level="([^"]+)"/g)].map(m => m[1]);
check('level chips match LEVELS',
  chipLevels.length === 5 && chipLevels.every(l => l in LEVELS));

// 9. Theme + accessibility.
check('style.css uses amber token', css.includes('var(--amber)'));
check('style.css uses cyan token', css.includes('var(--cyan)'));
check('reduced motion handled', css.includes('prefers-reduced-motion'));
check('focus-visible styling present', css.includes('focus-visible'));
check('promotion dialog present', html.includes('id="promotion-dialog"'));
check('game-over overlay present', html.includes('id="gameover-overlay"'));

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
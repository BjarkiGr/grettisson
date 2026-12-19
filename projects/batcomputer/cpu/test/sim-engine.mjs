/**
 * Direct import smoke via dynamic TypeScript transpile is heavy;
 * instead we spawn a tiny esbuild-free check by evaluating the built
 * mental model: ensure source files exist and export surface is stable.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const required = [
  'source/sim/index.ts',
  'source/sim/engine.ts',
  'source/sim/isa.ts',
  'source/sim/memory.ts',
  'source/sim/core/pipeline.ts',
  'source/sim/explain.ts'
];

let failed = false;
for (const rel of required) {
  const p = join(root, rel);
  if (!existsSync(p)) {
    console.error('FAIL: missing', rel);
    failed = true;
    continue;
  }
  const src = readFileSync(p, 'utf8');
  if (rel.endsWith('engine.ts') && !src.includes('export class Simulator')) {
    console.error('FAIL: Simulator missing');
    failed = true;
  }
  if (rel.endsWith('pipeline.ts') && !src.includes('export class CorePipeline')) {
    console.error('FAIL: CorePipeline missing');
    failed = true;
  }
  if (rel.endsWith('explain.ts') && !src.includes('export function explainOp')) {
    console.error('FAIL: explainOp missing');
    failed = true;
  }
  if (rel.endsWith('engine.ts') && !src.includes('nodePayload')) {
    console.error('FAIL: snapshot missing nodePayload');
    failed = true;
  }
  if (src.includes('from \'three\'') || src.includes('from "three"')) {
    console.error('FAIL: sim must stay Three-free:', rel);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log('ok — sim module surface Three-free');

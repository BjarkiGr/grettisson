import { MemorySystem } from '../source/sim/memory.ts';
import { CorePipeline } from '../source/sim/core/pipeline.ts';
import { parseExpression, flatten, evalNode } from '../source/lab/expr.ts';
import {
  addProgram,
  divProgram,
  fibProgram,
  mulProgram,
  powProgram,
  primeProgram,
  sumProgram
} from '../source/lab/programs.ts';
import { fibSequence, primesIn, sumRange } from '../source/lab/math.ts';

function run(program, limit = 200000) {
  const mem = new MemorySystem(1);
  const core = new CorePipeline(0, mem);
  core.loadProgram(program);
  for (let i = 0; i < limit && !(core.halted && core.inFlight.length === 0); i++) core.tick();
  if (!(core.halted && core.inFlight.length === 0)) throw new Error('program did not halt');
  return core;
}

function expect(name, got, want) {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
}

expect('add', run(addProgram(25, 17)).regs[3], 42);
expect('mul', run(mulProgram(12, 11)).regs[3], 132);
expect('div', run(divProgram(144, 12)).regs[3], 12);
expect('pow', run(powProgram(2, 10)).regs[3], 1024);
expect('sum', run(sumProgram(1, 20)).regs[3], sumRange(1, 20));
expect('primes', run(primeProgram(2, 20), 800000).regs[3], primesIn(2, 20).length);
expect('fib terms', run(fibProgram(8)).regs[3], 0);

const expr = flatten(parseExpression('(50 + 25) * 4'));
expect('expr', expr.value, 300);
expect('eval', evalNode(parseExpression('2^10')), 1024);
expect('fib math', fibSequence(6).join(','), '0,1,1,2,3,5');

console.log('lab programs ok');

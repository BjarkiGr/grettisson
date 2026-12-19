import { Simulator } from '../source/sim/engine.ts';
import { LabRuntime } from '../source/lab/runtime.ts';

function run(lab, limit = 400000) {
  for (let i = 0; i < limit && lab.state.status !== 'Complete'; i++) lab.simStep();
}

// LabRuntime advances from the simulator tick callback.
const sim = new Simulator(16);
const lab = new LabRuntime(sim);
lab.simStep = () => sim.step(1);
sim.afterTick = () => lab.afterCycle();

lab.runArithmetic('+', 25, 17);
run(lab);
if (lab.state.result !== '42') throw new Error('arith ' + lab.state.result);

lab.runSum(1, 16, 4);
run(lab);
if (lab.state.result !== '136') throw new Error('sum ' + lab.state.result);

lab.runFib(6);
run(lab, 800000);
if (lab.state.result !== '0, 1, 1, 2, 3, 5') throw new Error('fib ' + lab.state.result);

lab.runExpression('(50 + 25) * 4');
run(lab);
if (lab.state.result !== '300') throw new Error('expr ' + lab.state.result);

lab.runMatrix(2, 3, 2);
run(lab, 800000);
if (!lab.state.result) throw new Error('matrix empty');

lab.runPrimes(2, 12, 2);
run(lab, 2000000);
if (lab.state.result !== '2, 3, 5, 7, 11') throw new Error('primes ' + lab.state.result);

console.log('lab runtime ok', lab.state.result);

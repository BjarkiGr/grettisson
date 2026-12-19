import { applyCNOT, applyH, applyX, blochVector, createState, grover, measure, probabilities } from '../js/quantum.js';
import { TENSOR_A, TENSOR_B, forward, multiply, NET, neuronDetail, transfer } from '../js/engines.js';

function near(name, got, want) {
  if (Math.abs(got - want) > 1e-9) throw new Error(`${name}: ${got} != ${want}`);
}

const plus = createState(1);
applyH(plus, 0);
const p = probabilities(plus);
near('super 0', p[0], 0.5);
near('super 1', p[1], 0.5);

const bell = createState(2);
applyH(bell, 0);
applyCNOT(bell, 0, 1);
const bp = probabilities(bell);
near('bell 00', bp[0], 0.5);
near('bell 11', bp[3], 0.5);
near('bell 01', bp[1], 0);
const measured = measure(bell, () => 0.1);
if (measured !== 0 && measured !== 3) throw new Error('bell measure');

const search = grover(2, 2);
const gp = probabilities(search.state);
if (gp[2] < 0.99) throw new Error('grover did not amplify marked state, got ' + gp[2]);

const flip = createState(1);
applyX(flip, 0);
near('x', probabilities(flip)[1], 1);

const mac = multiply(TENSOR_A, TENSOR_B);
if (mac.out[0][0] !== 19 || mac.out[1][1] !== 50) throw new Error('tensor ' + JSON.stringify(mac.out));
if (mac.macs !== 8) throw new Error('macs');

const layers = forward([1, 0, 0], NET);
if (!(layers[2][0] > 0)) throw new Error('network');

const ground = blochVector(createState(1), 0);
near('bloch z', ground.z, 1);
const plusBloch = blochVector(plus, 0);
near('bloch x', plusBloch.x, 1);
const entangled = createState(2);
applyH(entangled, 0);
applyCNOT(entangled, 0, 1);
const mixed = blochVector(entangled, 0);
if (mixed.purity > 1e-6) throw new Error('bell reduced state should be mixed');
const neuron = neuronDetail([1, 0, 0], NET, 0, 0);
near('neuron sum', neuron.sum, 0.8 * 1 + 0.1);

const light = transfer(64, true);
const wire = transfer(64, false);
if (!(light.time < wire.time)) throw new Error('photonic model');

console.log('oracle ok');

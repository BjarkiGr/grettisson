export function multiply(a, b) {
  const out = a.map((row) => b[0].map((_, j) => row.reduce((sum, value, k) => sum + value * b[k][j], 0)));
  const ops = [];
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b[0].length; j++) {
      let partial = 0;
      for (let k = 0; k < b.length; k++) {
        const product = a[i][k] * b[k][j];
        partial += product;
        ops.push({ i, j, k, product, partial });
      }
    }
  }
  return { out, ops, macs: ops.length };
}

export const TENSOR_A = [
  [1, 2],
  [3, 4]
];
export const TENSOR_B = [
  [5, 6],
  [7, 8]
];

export function forward(inputs, layers) {
  const activations = [inputs.slice()];
  let current = inputs.slice();
  for (const layer of layers) {
    current = layer.weights.map((weights, n) => {
      const sum = weights.reduce((acc, w, i) => acc + w * current[i], layer.bias[n]);
      return sum > 0 ? sum : 0;
    });
    activations.push(current.slice());
  }
  return activations;
}

export const NET = [
  { weights: [[0.8, -0.4, 0.2], [0.1, 0.7, 0.5]], bias: [0.1, -0.2] },
  { weights: [[0.6, 0.9]], bias: [0.05] }
];

export function neuronDetail(inputs, layers, layerIndex, neuronIndex) {
  const activations = forward(inputs, layers);
  const incoming = activations[layerIndex];
  const layer = layers[layerIndex];
  const weights = layer.weights[neuronIndex];
  const bias = layer.bias[neuronIndex];
  const products = weights.map((weight, i) => ({ input: incoming[i], weight, product: weight * incoming[i] }));
  const sum = products.reduce((acc, item) => acc + item.product, bias);
  return { inputs: incoming, weights, bias, products, sum, activation: sum > 0 ? sum : 0 };
}

export function transfer(bytes, photonic) {
  // Illustrative model only: optical path has a higher nominal rate and a fixed setup cost.
  const rate = photonic ? 128 : 16;
  const setup = photonic ? 4 : 1;
  return { bytes, rate, setup, time: setup + bytes / rate, medium: photonic ? 'photonic' : 'electrical' };
}

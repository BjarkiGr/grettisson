// Dev tool: generates the example circuit JSON files.
// Run: node projects/logic-simulator/tools/make-examples.mjs
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/components/index.js';
import { Circuit } from '../src/core/circuit.js';
import { toJson } from '../src/core/serializer.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exDir = path.join(dir, 'examples');

function save(file, circuit) {
  writeFileSync(path.join(exDir, file), JSON.stringify(toJson(circuit), null, 2), 'utf8');
  console.log('wrote examples/' + file + '  (' + circuit.components.size + ' comps, ' + circuit.wires.length + ' wires)');
}

// 1. 4-bit ripple-carry adder built from four full adders (1-bit I/O).
{
  const c = new Circuit();
  c.name = '4-bit Adder';
  const A = [], B = [], sumLed = [];
  for (let i = 0; i < 4; i++) {
    A.push(c.addComponent('SWITCH', 60, 120 + i * 60));
    B.push(c.addComponent('SWITCH', 60, 380 + i * 60));
    sumLed.push(c.addComponent('LED', 255 + i * 150, 110));
  }
  const cin = c.addComponent('SWITCH', 60, 40);
  const cout = c.addComponent('LED', 850, 240);
  const fa = [];
  for (let i = 0; i < 4; i++) fa.push(c.addComponent('FULL_ADDER', 240 + i * 150, 240));

  // A = 5 (0101), B = 3 (0011) -> Sum = 8 (1000), Cout = 0
  A[0].props.value = 1; A[1].props.value = 0; A[2].props.value = 1; A[3].props.value = 0;
  B[0].props.value = 1; B[1].props.value = 1; B[2].props.value = 0; B[3].props.value = 0;
  cin.props.value = 0;

  for (let i = 0; i < 4; i++) {
    c.connect(A[i].id, 0, fa[i].id, 0);   // A -> FA.A
    c.connect(B[i].id, 0, fa[i].id, 1);   // B -> FA.B
    c.connect(fa[i].id, 0, sumLed[i].id, 0); // FA.Sum -> LED
    if (i < 3) c.connect(fa[i].id, 1, fa[i + 1].id, 2); // FA.Cout -> next Cin
  }
  c.connect(cin.id, 0, fa[0].id, 2);      // Cin -> FA0.Cin
  c.connect(fa[3].id, 1, cout.id, 0);     // FA3.Cout -> LED
  save('adder-4bit.json', c);
}

// 2. 8-bit register (REGISTER preset) with clock, enable and reset.
{
  const c = new Circuit();
  c.name = '8-bit Register';
  const input = c.addComponent('INPUT', 60, 220, { width: 8, value: 165 });
  const reg = c.addComponent('REGISTER', 260, 220, { width: 8 });
  const output = c.addComponent('OUTPUT', 470, 220, { width: 8 });
  const clk = c.addComponent('CLOCK', 60, 80, { period: 4 });
  const en = c.addComponent('SWITCH', 60, 340); en.props.value = 1;
  const rst = c.addComponent('SWITCH', 60, 420); rst.props.value = 0;
  c.connect(input.id, 0, reg.id, 0);   // D
  c.connect(clk.id, 0, reg.id, 1);     // CLK
  c.connect(en.id, 0, reg.id, 2);      // EN
  c.connect(rst.id, 0, reg.id, 3);     // RST
  c.connect(reg.id, 0, output.id, 0);  // Q
  save('register-8bit.json', c);
}

// 3. RAM demo: write a value, then read it back.
{
  const c = new Circuit();
  c.name = 'RAM Demo';
  const addr = c.addComponent('INPUT', 60, 120, { width: 4, value: 5 });
  const data = c.addComponent('INPUT', 60, 220, { width: 8, value: 42 });
  const clk = c.addComponent('CLOCK', 60, 40, { period: 4 });
  const we = c.addComponent('SWITCH', 60, 320); we.props.value = 1;
  const oe = c.addComponent('HIGH', 60, 400);
  const ram = c.addComponent('RAM', 280, 200, { width: 8, addrWidth: 4 });
  const output = c.addComponent('OUTPUT', 490, 200, { width: 8 });
  c.connect(data.id, 0, ram.id, 0);   // D
  c.connect(addr.id, 0, ram.id, 1);   // A
  c.connect(we.id, 0, ram.id, 2);     // WE
  c.connect(clk.id, 0, ram.id, 3);    // CLK
  c.connect(oe.id, 0, ram.id, 4);     // OE
  c.connect(ram.id, 0, output.id, 0); // Q
  save('ram-demo.json', c);
}
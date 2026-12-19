import { adderBit, bits, hex, opName } from './sim.js';
import { dLatchNodes, evalGate, transistorsFor } from './logic.js';

export const MODULES = [
  { id: 'clock', title: 'Clock', role: 'Steps the machine' },
  { id: 'pc', title: 'Program counter', role: 'Holds the next address' },
  { id: 'mar', title: 'MAR', role: 'Address register for RAM' },
  { id: 'ram', title: 'RAM', role: '256 bytes of program and data' },
  { id: 'control', title: 'Control', role: 'Turns the opcode into signals' },
  { id: 'bus', title: 'Bus', role: 'Eight shared data wires' },
  { id: 'ir', title: 'Instruction register', role: 'Holds the fetched instruction' },
  { id: 'a', title: 'Register A', role: 'Accumulator' },
  { id: 'alu', title: 'ALU', role: 'Adds or subtracts A and B' },
  { id: 'b', title: 'Register B', role: 'Second ALU operand' },
  { id: 'flags', title: 'Flags', role: 'Zero and carry' },
  { id: 'output', title: 'Output', role: 'Shows the result' }
];

const SIGNAL_HELP = {
  CO: 'PC out — program counter drives the bus',
  MI: 'MAR in — memory address register loads from the bus',
  RO: 'RAM out — RAM drives the bus',
  RI: 'RAM in — RAM writes the bus',
  IO: 'IR out — low nibble of the instruction goes on the bus',
  II: 'IR in — instruction register loads from the bus',
  AI: 'A in — register A loads from the bus',
  AO: 'A out — register A drives the bus',
  BI: 'B in — register B loads from the bus',
  OI: 'OUT in — output register loads from the bus',
  CE: 'Count enable — program counter increments',
  J: 'Jump — program counter loads from the bus',
  FI: 'Flags in — zero and carry latch the ALU result',
  EO: 'ALU out — ALU drives the bus',
  SU: 'Subtract — ALU forms A minus B',
  HLT: 'Halt — clock stops'
};

export function signalHelp(name) {
  return SIGNAL_HELP[name] || name;
}

function held(snap, key) {
  return snap[key];
}

function loadEnable(snap, moduleId) {
  const s = snap.signals;
  if (moduleId === 'a') return !!s.AI;
  if (moduleId === 'b') return !!s.BI;
  if (moduleId === 'ir') return !!s.II;
  if (moduleId === 'mar') return !!s.MI;
  if (moduleId === 'output') return !!s.OI;
  if (moduleId === 'pc') return !!(s.CE || s.J);
  if (moduleId === 'flags') return !!s.FI;
  return false;
}

function regValue(snap, moduleId) {
  if (moduleId === 'pc') return snap.pc;
  if (moduleId === 'mar') return snap.mar;
  if (moduleId === 'ir') return snap.ir;
  if (moduleId === 'a') return snap.a;
  if (moduleId === 'b') return snap.b;
  if (moduleId === 'output') return snap.out;
  if (moduleId === 'flags') return (snap.zero ? 2 : 0) | (snap.carry ? 1 : 0);
  return 0;
}

function regWidth(moduleId) {
  if (moduleId === 'pc' || moduleId === 'mar') return 8;
  if (moduleId === 'flags') return 2;
  return 8;
}

export function describe(path, snap) {
  rememberRow(path, snap);
  if (!path.length) return boardView(snap);
  if (path.length > 1) {
    const parent = sceneFor(path.slice(0, -1), snap);
    if (parent.level === 'gates') return transistorScene(parent, path[path.length - 1]);
  }
  return sceneFor(path, snap);
}

function sceneFor(path, snap) {
  if (path.length === 1) return moduleView(path[0], snap);
  return blockView(path[0], path[1], snap, path);
}

function boardView(snap) {
  return {
    level: 'board',
    title: '8-bit breadboard CPU',
    role: 'Click any labeled part to open it.',
    live: snap.explain
  };
}

function moduleView(id, snap) {
  const meta = MODULES.find((m) => m.id === id);
  if (id === 'ram') {
    const page = snap.mar & 0xf0;
    const items = [{ id: 'decoder', title: 'Address decoder', subtitle: `MAR ${snap.mar} selects low nibble ${snap.mar & 15}`, hot: true }];
    for (let row = 0; row < 16; row++) {
      const addr = page + row;
      items.push({
        id: `row${addr}`,
        title: `Byte ${addr}`,
        subtitle: `${hex(snap.ram[addr])}  ${snap.ram[addr]}`,
        hot: addr === snap.mar
      });
    }
    return pack(meta, 'blocks', items, ramLive(snap));
  }
  if (id === 'alu') {
    const items = [{ id: 'mode', title: 'Add / subtract', subtitle: snap.signals.SU ? 'subtract: B is inverted' : 'add: B passes through', hot: !!snap.signals.EO || !!snap.signals.SU }];
    for (let bit = 0; bit < 8; bit++) {
      const a = adderBit(asCpu(snap), bit);
      items.push({
        id: `fa${bit}`,
        title: `Full adder ${bit}`,
        subtitle: `${a.a} + ${a.b} + ${a.cin} → ${a.sum} carry ${a.cout}`,
        hot: !!snap.signals.EO
      });
    }
    return pack(meta, 'blocks', items, aluLive(snap));
  }
  if (id === 'control') {
    const items = [
      { id: 'stepper', title: 'Step counter', subtitle: snap.step < 0 ? 'ready for T0' : `now finishing T${snap.step}`, hot: true },
      { id: 'decoder', title: 'Opcode decoder', subtitle: snap.cycles ? opName(snap.op) : 'no instruction yet', hot: snap.step === 2 }
    ];
    for (const name of Object.keys(SIGNAL_HELP)) {
      items.push({
        id: `sig-${name}`,
        title: `${name} · ${snap.signals[name] ? 'high' : 'low'}`,
        subtitle: SIGNAL_HELP[name],
        hot: !!snap.signals[name]
      });
    }
    return pack(meta, 'blocks', items, snap.explain);
  }
  if (id === 'bus') {
    const items = bits(snap.bus).map((bit, idx) => {
      const n = 7 - idx;
      return { id: `bit${n}`, title: `Bus bit ${n}`, subtitle: String(bit), hot: bit === 1, bit };
    });
    return pack(meta, 'blocks', items, snap.busFrom ? `Driven by ${snap.busFrom}: ${hex(snap.bus)} (${snap.bus}).` : 'Nobody is driving the bus. The wires sit at 0.');
  }
  if (id === 'clock') {
    const items = [
      { id: 'osc', title: 'Oscillator', subtitle: snap.halted ? 'stopped by HLT' : 'free running', hot: !snap.halted },
      { id: 'enable', title: 'Clock enable', subtitle: snap.halted ? 'blocked' : 'passes pulses', hot: !snap.halted },
      { id: 'lamp', title: 'Clock lamp', subtitle: 'blinks on each step', hot: true }
    ];
    return pack(meta, 'blocks', items, snap.halted ? 'The halt line is holding the clock off.' : 'Each pulse advances one microstep: T0 through T5, then the next instruction.');
  }
  if (id === 'flags') {
    return pack(meta, 'blocks', [
      { id: 'zero', title: 'Zero flag', subtitle: snap.zero ? 'set — result was 0' : 'clear', hot: snap.zero },
      { id: 'carry', title: 'Carry flag', subtitle: snap.carry ? 'set' : 'clear', hot: snap.carry }
    ], `Zero is ${snap.zero ? 'set' : 'clear'}. Carry is ${snap.carry ? 'set' : 'clear'}. Flags update when the ALU writes A.`);
  }
  if (id === 'output') {
    const items = bitItems('output', snap.out, 8, loadEnable(snap, 'output'));
    items.push({ id: 'display', title: 'Decimal display', subtitle: String(snap.out), hot: true });
    return pack(meta, 'blocks', items, `Output register holds ${snap.out} (0x${hex(snap.out)}).`);
  }

  const width = regWidth(id);
  const value = regValue(snap, id);
  return pack(meta, 'blocks', bitItems(id, value, width, loadEnable(snap, id)), registerLive(id, snap, value));
}

function bitItems(moduleId, value, width, loading) {
  const items = [];
  for (let bit = width - 1; bit >= 0; bit--) {
    const q = (value >> bit) & 1;
    items.push({
      id: `bit${bit}`,
      title: moduleId === 'flags' ? (bit === 1 ? 'Zero bit' : 'Carry bit') : `Bit ${bit}`,
      subtitle: loading ? `load ${q}` : `holds ${q}`,
      hot: q === 1,
      bit: q
    });
  }
  return items;
}

function blockView(moduleId, blockId, snap, path = [moduleId, blockId]) {
  if (moduleId === 'ram' && path[1] && path[1].startsWith('row') && path[2] && path[2].startsWith('bit')) {
    blockId = path[2];
  }
  if (moduleId === 'alu' && path[1] === 'mode' && path[2]) blockId = path[2];
  if (moduleId === 'output' && path[1] === 'display' && path[2]) blockId = path[2];
  if (moduleId === 'ram' && blockId === 'decoder') {
    return gateScene('RAM address decoder', `The low four address bits select a row. MAR ${snap.mar} lights row ${snap.mar & 15} of this page.`, decoderGates(snap.mar & 15), 'Each output is an AND of the four low address bits, some inverted. The high bits choose which page of RAM is visible.');
  }
  if (moduleId === 'ram' && blockId.startsWith('row')) {
    const row = Number(blockId.slice(3));
    const value = snap.ram[row];
    const items = bitItems('ram', value, 8, row === snap.mar && snap.signals.RI);
    return {
      level: 'blocks',
      title: `RAM byte ${row}`,
      role: row === snap.mar ? 'This row is selected by the MAR.' : 'Stored byte. Click a bit to open its latch.',
      items,
      live: `Byte ${row} holds ${value} (0x${hex(value)}).`
    };
  }
  if (moduleId === 'alu' && blockId === 'mode') {
    const items = [];
    for (let bit = 7; bit >= 0; bit--) {
      const raw = (snap.b >> bit) & 1;
      const y = raw ^ (snap.signals.SU ? 1 : 0);
      items.push({ id: `bx${bit}`, title: `B${bit} XOR SU`, subtitle: `${raw} xor ${snap.signals.SU ? 1 : 0} = ${y}`, hot: !!snap.signals.SU });
    }
    return { level: 'blocks', title: 'Add / subtract select', role: 'Subtract inverts every B bit and sets carry-in to 1.', items, live: snap.signals.SU ? 'SU is high, so the ALU is subtracting.' : 'SU is low, so the ALU is adding.' };
  }
  if (moduleId === 'alu' && blockId.startsWith('fa')) {
    const bit = Number(blockId.slice(2));
    return gateScene(`Full adder bit ${bit}`, 'Sum and carry from A, B, and carry-in.', fullAdderGates(asCpu(snap), bit), fullAdderLive(snap, bit));
  }
  if (moduleId === 'alu' && blockId.startsWith('bx')) {
    const bit = Number(blockId.slice(2));
    const raw = (snap.b >> bit) & 1;
    const su = snap.signals.SU ? 1 : 0;
    return gateScene(`B${bit} XOR SU`, 'One XOR chooses add or subtract for this bit.', [
      gate('xor', 'XOR', 280, 160, [raw, su], `B${bit}`, 'SU')
    ], `B bit is ${raw}. SU is ${su}. Output to the adder is ${raw ^ su}.`);
  }
  if (moduleId === 'control' && blockId === 'stepper') {
    return gateScene('Step counter', 'A ring of six steps. Each clock advances one lamp.', stepperGates(snap), snap.step < 0 ? 'Reset leaves the counter ready to enter T0.' : `The last completed step is T${snap.step}.`);
  }
  if (moduleId === 'control' && blockId === 'decoder') {
    return gateScene('Opcode decoder', 'The high nibble of the instruction register selects one opcode line.', opcodeGates(snap), snap.cycles ? `Opcode ${opName(snap.op)} is selected.` : 'No instruction has been fetched yet.');
  }
  if (moduleId === 'control' && blockId.startsWith('sig-')) {
    const name = blockId.slice(4);
    return gateScene(`Control signal ${name}`, signalHelp(name), signalGates(name, snap), `${name} is ${snap.signals[name] ? 'high' : 'low'} on this step.`);
  }
  if (moduleId === 'clock' && blockId === 'osc') {
    return gateScene('Clock oscillator', 'Three inverters in a ring. The output keeps flipping.', oscillatorGates(), 'A ring oscillator has no stable state. This page shows one frozen instant of that flip.');
  }
  if (moduleId === 'clock' && (blockId === 'enable' || blockId === 'lamp')) {
    const run = snap.halted ? 0 : 1;
    return gateScene(blockId === 'enable' ? 'Clock enable' : 'Clock lamp driver', 'Halt blocks the clock with an AND gate, then a buffer drives the lamp.', [
      gate('haltn', 'NOT', 120, 150, [snap.halted ? 1 : 0], 'HLT'),
      gate('and', 'AND', 300, 150, [1, run], 'CLK', 'not HLT'),
      gate('buf', 'BUF', 500, 150, [run], 'enabled clock')
    ], snap.halted ? 'HLT is high, so the enabled clock is 0.' : 'HLT is low, so clock pulses pass through.');
  }
  if (moduleId === 'flags' && blockId === 'zero') {
    return gateScene('Zero detect', 'Zero is set when every bit of A is 0.', zeroGates(snap.a), `A is ${snap.a}. Zero flag is ${snap.zero ? 'set' : 'clear'}.`);
  }
  if (moduleId === 'flags' && blockId === 'carry') {
    return gateScene('Carry latch', 'On an ALU write, the carry latch stores the adder carry-out.', dLatchGates(snap.aluCarry ? 1 : 0, snap.signals.FI ? 1 : 0, snap.carry ? 1 : 0, 'ALU carry', 'FI'), `Stored carry is ${snap.carry ? 1 : 0}.`);
  }
  if (moduleId === 'bus' && blockId.startsWith('bit')) {
    const bit = Number(blockId.slice(3));
    const value = (snap.bus >> bit) & 1;
    return gateScene(`Bus bit ${bit}`, 'A tri-state buffer puts one register bit onto the shared wire.', busBitGates(snap, bit), snap.busFrom ? `${snap.busFrom} is driving bit ${bit} = ${value}.` : `Bit ${bit} is idle at 0.`);
  }
  if (moduleId === 'output' && blockId === 'display') {
    return {
      level: 'blocks',
      title: 'Decimal display',
      role: 'The output byte lights a decimal readout.',
      items: [
        { id: 'tens', title: 'Tens', subtitle: String(Math.floor(snap.out / 10)), hot: snap.out >= 10 },
        { id: 'ones', title: 'Ones', subtitle: String(snap.out % 10), hot: true },
        { id: 'decode', title: 'Binary to decimal', subtitle: `0x${hex(snap.out)} → ${snap.out}`, hot: true }
      ],
      live: `The display reads ${snap.out}.`
    };
  }
  if (blockId.startsWith('bit')) {
    const bit = Number(blockId.slice(3));
    const width = moduleId === 'ram' ? 8 : regWidth(moduleId === 'output' ? 'output' : moduleId);
    void width;
    const value = moduleId === 'ram' ? snap.ram[snap._row ?? 0] : regValue(snap, moduleId);
    // RAM bits are opened from a row; the row index is stored on the path by the caller via snap.ramRow
    const row = snap.ramRow ?? snap.mar;
    const q = moduleId === 'ram' ? ((snap.ram[row] >> bit) & 1) : ((regValue(snap, moduleId) >> bit) & 1);
    const d = dataBitFor(moduleId, bit, snap);
    const en = moduleId === 'ram' ? ((snap.ramRow ?? snap.mar) === snap.mar && snap.signals.RI ? 1 : 0) : loadEnable(snap, moduleId) ? 1 : 0;
    return gateScene(
      `${titleOf(moduleId)} bit ${bit}`,
      'A D latch. When the load line is high, Q follows D. When it is low, Q holds.',
      dLatchGates(d, en, q, 'D', 'LOAD'),
      `D=${d}, LOAD=${en}, Q=${q}.`
    );
  }
  if (moduleId === 'output' && (blockId === 'tens' || blockId === 'ones' || blockId === 'decode')) {
    return gateScene('Display slice', 'The decimal readout is a small decoder. This slice shows the ones digit bit 0 as a lamp driver.', [
      gate('buf', 'BUF', 260, 160, [snap.out & 1], 'OUT bit 0')
    ], `Output value ${snap.out}.`);
  }
  if (moduleId === 'pc' && blockId.startsWith('bit')) {
    // handled above
  }

  const bit = blockId.startsWith('bit') ? Number(blockId.slice(3)) : 0;
  const q = (regValue(snap, moduleId) >> bit) & 1;
  return gateScene(titleOf(moduleId), 'Opened part', dLatchGates(q, 0, q, 'D', 'LOAD'), '');
}

function transistorScene(scene, gateId) {
  const g = (scene.gates || []).find((item) => item.id === gateId) || scene.gates?.[0];
  if (!g) {
    return { level: 'transistors', title: 'Transistors', role: '', transistors: transistorsFor('NOT', [0]), live: '' };
  }
  const tx = transistorsFor(g.type, g.inputs);
  return {
    level: 'transistors',
    title: `${g.type} gate`,
    role: `Inputs ${g.inputs.join(', ')} → output ${g.out}. Click is the bottom of this path.`,
    transistors: tx,
    gate: g,
    live: tx.note
  };
}

function pack(meta, level, items, live) {
  return { level, title: meta.title, role: meta.role, items, live };
}

function gateScene(title, role, gates, live) {
  return {
    level: 'gates',
    title,
    role,
    gates,
    items: gates.map((g) => ({ id: g.id, title: g.type, subtitle: `out ${g.out}` })),
    live
  };
}

function gate(id, type, x, y, inputs, ...names) {
  return { id, type, x, y, inputs, out: evalGate(type, inputs), names };
}

function dLatchGates(d, en, qHeld, dName, enName) {
  const n = dLatchNodes(d, en, qHeld);
  return [
    gate('notd', 'NOT', 90, 70, [n.D], dName),
    gate('nandS', 'NAND', 250, 70, [n.D, n.EN], dName, enName),
    gate('nandR', 'NAND', 250, 230, [n.nD, n.EN], 'not D', enName),
    gate('nandQ', 'NAND', 460, 70, [n.S, n.nQ], 'S', 'not Q'),
    gate('nandNQ', 'NAND', 460, 230, [n.R, n.Q], 'R', 'Q')
  ];
}

function fullAdderGates(cpu, bit) {
  const a = adderBit(cpu, bit);
  const axb = a.a ^ a.b;
  return [
    gate('xor1', 'XOR', 140, 80, [a.a, a.b], `A${bit}`, `B${bit}`),
    gate('xor2', 'XOR', 340, 80, [axb, a.cin], 'A xor B', `Cin`),
    gate('and1', 'AND', 140, 230, [a.a, a.b], `A${bit}`, `B${bit}`),
    gate('and2', 'AND', 340, 230, [a.cin, axb], 'Cin', 'A xor B'),
    gate('or1', 'OR', 540, 230, [a.a & a.b, a.cin & axb], 'A and B', 'Cin and xor')
  ];
}

function fullAdderLive(snap, bit) {
  const a = adderBit(asCpu(snap), bit);
  return `Bit ${bit}: A=${a.a}, B=${a.bRaw}${a.su ? ' inverted to ' + a.b : ''}, carry-in ${a.cin}. Sum ${a.sum}, carry-out ${a.cout}.`;
}

function decoderGates(addr) {
  const gates = [];
  for (let i = 0; i < 4; i++) {
    const bit = (addr >> i) & 1;
    if (!bit) gates.push(gate(`n${i}`, 'NOT', 80, 40 + i * 70, [bit], `A${i}`));
  }
  const b0 = addr & 1;
  const b1 = (addr >> 1) & 1;
  const and01 = b0 & b1;
  gates.push(gate('and01', 'AND', 280, 80, [b0, b1], 'A0', 'A1'));
  gates.push(gate('and23', 'AND', 280, 200, [(addr >> 2) & 1, (addr >> 3) & 1], 'A2', 'A3'));
  gates.push(gate('row', 'AND', 480, 140, [and01, ((addr >> 2) & 1) & ((addr >> 3) & 1)], 'A0·A1', 'A2·A3'));
  return gates;
}

function stepperGates(snap) {
  const step = snap.step < 0 ? 0 : (snap.step + 1) % 6;
  const gates = [];
  for (let i = 0; i < 6; i++) {
    gates.push(gate(`t${i}`, 'BUF', 70 + (i % 3) * 180, 70 + Math.floor(i / 3) * 140, [i === step ? 1 : 0], `T${i}`));
  }
  return gates;
}

function opcodeGates(snap) {
  const op = snap.cycles ? snap.op : 0;
  const gates = [];
  for (let i = 0; i < 4; i++) {
    const bit = (snap.ir >> (4 + i)) & 1;
    gates.push(gate(`ir${i}`, 'BUF', 70, 36 + i * 70, [bit], `IR${4 + i}`));
  }
  gates.push(gate('hi', 'AND', 280, 80, [(op >> 4) & 1, (op >> 5) & 1], 'op4', 'op5'));
  gates.push(gate('lo', 'AND', 280, 200, [(op >> 6) & 1, (op >> 7) & 1], 'op6', 'op7'));
  gates.push(gate('sel', 'AND', 480, 140, [((op >> 4) & 1) & ((op >> 5) & 1), ((op >> 6) & 1) & ((op >> 7) & 1)], 'low pair', 'high pair'));
  return gates;
}

function signalGates(name, snap) {
  const on = snap.signals[name] ? 1 : 0;
  const stepNow = snap.step < 0 ? 0 : snap.step;
  const tBit = 1;
  return [
    gate('step', 'BUF', 80, 80, [tBit], `T${stepNow}`),
    gate('op', 'BUF', 80, 220, [snap.cycles ? 1 : 0], snap.cycles ? opName(snap.op) : 'opcode'),
    gate('and', 'AND', 300, 150, [tBit, on], 'step', 'opcode match'),
    gate('buf', 'BUF', 500, 150, [on], name)
  ];
}

function oscillatorGates() {
  return [
    gate('i1', 'NOT', 100, 150, [1], 'ring'),
    gate('i2', 'NOT', 280, 150, [0], 'ring'),
    gate('i3', 'NOT', 460, 150, [1], 'ring')
  ];
}

function zeroGates(a) {
  const gates = [];
  let acc = 1;
  for (let i = 0; i < 8; i++) {
    const bit = (a >> i) & 1;
    gates.push(gate(`n${i}`, 'NOT', 60, 24 + i * 36, [bit], `A${i}`));
  }
  // tree of ANDs on inverted bits, drawn as two group ANDs plus a final AND
  const low = ((~a) & 0xf) === 0xf ? 1 : 0;
  const high = ((~a) & 0xf0) === 0xf0 ? 1 : 0;
  gates.push(gate('low', 'AND', 260, 80, [low, 1], 'A0–A3 zero', '1'));
  gates.push(gate('high', 'AND', 260, 220, [high, 1], 'A4–A7 zero', '1'));
  gates.push(gate('z', 'AND', 460, 150, [low, high], 'low zero', 'high zero'));
  void acc;
  return gates;
}

function busBitGates(snap, bit) {
  const value = (snap.bus >> bit) & 1;
  const enable = snap.busFrom ? 1 : 0;
  return [
    gate('data', 'BUF', 90, 90, [value], 'driver bit'),
    gate('en', 'BUF', 90, 230, [enable], 'output enable'),
    gate('pass', 'AND', 320, 150, [value, enable], 'bit', 'enable')
  ];
}

function dataBitFor(moduleId, bit, snap) {
  if (moduleId === 'ram') {
    if ((snap.ramRow ?? snap.mar) === snap.mar && snap.signals.RI) return (snap.bus >> bit) & 1;
    return (snap.ram[snap.ramRow ?? snap.mar] >> bit) & 1;
  }
  if (!loadEnable(snap, moduleId)) return (regValue(snap, moduleId) >> bit) & 1;
  if (moduleId === 'pc' && snap.signals.CE && !snap.signals.J) return ((snap.pc) >> bit) & 1;
  return (snap.bus >> bit) & 1;
}

function titleOf(id) {
  return MODULES.find((m) => m.id === id)?.title || id;
}

function registerLive(id, snap, value) {
  const load = loadEnable(snap, id);
  return `${titleOf(id)} holds ${value} (0x${hex(value, regWidth(id) > 4 ? 2 : 1)}). ${load ? 'The load line is high, so this clock writes the bus into the register.' : 'The load line is low, so the bits stay put.'}`;
}

function ramLive(snap) {
  return `MAR points at ${snap.mar}. That byte is ${snap.ram[snap.mar]} (0x${hex(snap.ram[snap.mar])}).`;
}

function aluLive(snap) {
  const mode = snap.signals.SU ? 'subtract' : 'add';
  return `ALU is set to ${mode}. A=${snap.a}, B=${snap.b}, result ${snap.alu}, carry ${snap.aluCarry ? 1 : 0}.`;
}

function asCpu(snap) {
  return { a: snap.a, b: snap.b, signals: snap.signals };
}

export function childPath(path, id, snap) {
  const next = path.concat(id);
  if (path[0] === 'ram' && path[1] && path[1].startsWith('row') && id.startsWith('bit')) {
    snap.ramRow = Number(path[1].slice(3));
  }
  return next;
}

export function rememberRow(path, snap) {
  if (path[0] === 'ram' && path[1] && path[1].startsWith('row')) snap.ramRow = Number(path[1].slice(3));
  else if (snap.ramRow == null) snap.ramRow = snap.mar;
}

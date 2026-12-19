/** Gate and CMOS transistor models used by the drill-down views. */

export function evalGate(type, inputs) {
  const a = inputs[0] ? 1 : 0;
  const b = inputs[1] ? 1 : 0;
  switch (type) {
    case 'NOT':
      return a ? 0 : 1;
    case 'AND':
      return a & b;
    case 'OR':
      return a | b;
    case 'NAND':
      return a & b ? 0 : 1;
    case 'NOR':
      return a | b ? 0 : 1;
    case 'XOR':
      return a ^ b;
    case 'XNOR':
      return a ^ b ? 0 : 1;
    case 'BUF':
      return a;
    default:
      return 0;
  }
}

/**
 * CMOS transistor picture for one gate.
 * on=true means the transistor is conducting.
 */
export function transistorsFor(type, inputs) {
  const a = inputs[0] ? 1 : 0;
  const b = inputs.length > 1 ? (inputs[1] ? 1 : 0) : 0;
  const out = evalGate(type, inputs);

  if (type === 'NOT' || type === 'BUF') {
    const inv = type === 'NOT' ? out : a ? 0 : 1;
    const devices = cmosInverter(type === 'NOT' ? a : a, 'A');
    if (type === 'BUF') {
      return {
        out,
        note: 'A buffer is two inverters in a row. The first flips the bit, the second flips it back.',
        devices: [
          ...cmosInverter(a, 'A').map((d) => ({ ...d, id: '1' + d.id, stage: 'first inverter' })),
          ...cmosInverter(inv, 'mid').map((d) => ({ ...d, id: '2' + d.id, stage: 'second inverter' }))
        ]
      };
    }
    return {
      out,
      note: a
        ? 'Input A is 1. The NMOS transistor is on and pulls the output down to 0. The PMOS transistor is off.'
        : 'Input A is 0. The PMOS transistor is on and pulls the output up to 1. The NMOS transistor is off.',
      devices
    };
  }

  if (type === 'NAND') {
    return {
      out,
      note:
        a && b
          ? 'Both inputs are 1, so both NMOS transistors conduct in series and the output is pulled to 0.'
          : 'At least one input is 0, so a PMOS transistor conducts and the output is pulled up to 1.',
      devices: [
        { id: 'PA', kind: 'PMOS', gate: 'A', on: !a, role: 'pull-up' },
        { id: 'PB', kind: 'PMOS', gate: 'B', on: !b, role: 'pull-up' },
        { id: 'NA', kind: 'NMOS', gate: 'A', on: !!a, role: 'pull-down' },
        { id: 'NB', kind: 'NMOS', gate: 'B', on: !!b, role: 'pull-down' }
      ]
    };
  }

  if (type === 'NOR') {
    return {
      out,
      note:
        !a && !b
          ? 'Both inputs are 0, so both PMOS transistors conduct in series and the output is pulled up to 1.'
          : 'At least one input is 1, so an NMOS transistor conducts and the output is pulled down to 0.',
      devices: [
        { id: 'PA', kind: 'PMOS', gate: 'A', on: !a, role: 'pull-up' },
        { id: 'PB', kind: 'PMOS', gate: 'B', on: !b, role: 'pull-up' },
        { id: 'NA', kind: 'NMOS', gate: 'A', on: !!a, role: 'pull-down' },
        { id: 'NB', kind: 'NMOS', gate: 'B', on: !!b, role: 'pull-down' }
      ]
    };
  }

  if (type === 'AND') {
    const nand = a & b ? 0 : 1;
    return {
      out,
      note: 'An AND gate is a NAND gate followed by an inverter. The transistors below are that pair.',
      devices: [
        ...transistorsFor('NAND', [a, b]).devices.map((d) => ({ ...d, stage: 'NAND' })),
        ...cmosInverter(nand, 'NAND out').map((d) => ({ ...d, id: 'I' + d.id, stage: 'inverter' }))
      ]
    };
  }

  if (type === 'OR') {
    const nor = a | b ? 0 : 1;
    return {
      out,
      note: 'An OR gate is a NOR gate followed by an inverter. The transistors below are that pair.',
      devices: [
        ...transistorsFor('NOR', [a, b]).devices.map((d) => ({ ...d, stage: 'NOR' })),
        ...cmosInverter(nor, 'NOR out').map((d) => ({ ...d, id: 'I' + d.id, stage: 'inverter' }))
      ]
    };
  }

  if (type === 'XOR' || type === 'XNOR') {
    const axb = a ^ b;
    const y = type === 'XOR' ? axb : axb ? 0 : 1;
    return {
      out: y,
      note:
        type === 'XOR'
          ? 'This XOR is built from inverters and transmission gates. The output is 1 only when the inputs differ.'
          : 'This XNOR is an XOR followed by an inverter. The output is 1 when the inputs match.',
      devices: xorDevices(a, b, type === 'XNOR')
    };
  }

  return { out, note: '', devices: [] };
}

function cmosInverter(input, gateName) {
  const a = input ? 1 : 0;
  return [
    { id: 'P', kind: 'PMOS', gate: gateName, on: !a, role: 'pull-up' },
    { id: 'N', kind: 'NMOS', gate: gateName, on: !!a, role: 'pull-down' }
  ];
}

function xorDevices(a, b, invert) {
  const devices = [
    ...cmosInverter(a, 'A').map((d) => ({ ...d, id: 'A' + d.id, stage: 'invert A' })),
    ...cmosInverter(b, 'B').map((d) => ({ ...d, id: 'B' + d.id, stage: 'invert B' })),
    { id: 'TA', kind: 'TG', gate: 'A / not A', on: true, role: a ? 'passes not B' : 'passes B', stage: 'select' },
    { id: 'TB', kind: 'TG', gate: 'B path', on: true, role: 'feeds the mux', stage: 'select' }
  ];
  if (invert) {
    const xor = a ^ b;
    devices.push(...cmosInverter(xor, 'XOR').map((d) => ({ ...d, id: 'X' + d.id, stage: 'output inverter' })));
  }
  return devices;
}

/** Stable D-latch nodes. en=1 follows D; en=0 holds Q. */
export function dLatchNodes(d, en, qHeld) {
  const D = d ? 1 : 0;
  const EN = en ? 1 : 0;
  const Q = EN ? D : qHeld ? 1 : 0;
  const nD = D ? 0 : 1;
  const S = EN ? (D ? 0 : 1) : 1;
  const R = EN ? (D ? 1 : 0) : 1;
  const nQ = Q ? 0 : 1;
  return { D, EN, nD, S, R, Q, nQ };
}

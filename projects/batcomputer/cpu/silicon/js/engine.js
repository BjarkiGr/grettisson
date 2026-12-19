/** Manufacturing stages and verified scale comparisons. */

export const STAGES = [
  { id: 'purify', title: 'Silicon purification', blurb: 'Quartz sand is refined into electronic-grade silicon, far purer than ordinary metal.' },
  { id: 'crystal', title: 'Crystal growth', blurb: 'A seed crystal is drawn from molten silicon to grow a single-crystal ingot, often by the Czochralski process.' },
  { id: 'wafer', title: 'Wafer slicing and polishing', blurb: 'The ingot is sliced into thin wafers. Modern leading-edge fabs commonly use 300 mm wafers.' },
  { id: 'resist', title: 'Photoresist application', blurb: 'A light-sensitive coating is spun onto the wafer so a pattern can be recorded.' },
  { id: 'litho', title: 'Photolithography', blurb: 'Light, often extreme ultraviolet in advanced fabs, prints a mask pattern into the resist.' },
  { id: 'etch', title: 'Etching', blurb: 'Unprotected material is removed so the printed pattern becomes a physical structure.' },
  { id: 'deposit', title: 'Deposition', blurb: 'Thin films of insulating or conducting material are added to build up layers.' },
  { id: 'dope', title: 'Doping and implantation', blurb: 'Selected atoms are introduced so silicon becomes n-type or p-type and can form transistors.' },
  { id: 'layers', title: 'Layer formation', blurb: 'These steps repeat many times, stacking transistors and the metal wires that connect them.' },
  { id: 'inspect', title: 'Inspection and testing', blurb: 'Wafers are measured and electrically tested so defective dies can be marked.' },
  { id: 'dice', title: 'Dicing', blurb: 'The wafer is cut into individual dies.' },
  { id: 'package', title: 'Chip packaging', blurb: 'A working die is mounted, wired to a package, and protected so it can sit on a circuit board.' }
];

/** Approximate, labelled educational scales. Process-node names are not literal transistor widths. */
export const SCALES = [
  { id: 'hair', name: 'Human hair', metres: 70e-6, note: 'Often about 50–100 µm; 70 µm is a common teaching value.' },
  { id: 'dust', name: 'Dust particle', metres: 10e-6, note: 'Highly variable. 10 µm is a typical fine-dust teaching size, not every speck.' },
  { id: 'feature', name: 'Illustrative transistor feature', metres: 20e-9, note: 'A modern feature can be tens of nanometres. A “3 nm” or “5 nm” node name is a generation label, not a ruler measurement of every transistor.' },
  { id: 'wafer', name: '300 mm silicon wafer', metres: 0.3, note: 'The current mainstream wafer diameter for advanced logic fabs.' }
];

export function transistorState(gateHigh, nmos) {
  const on = nmos ? Boolean(gateHigh) : !gateHigh;
  return {
    gateHigh: Boolean(gateHigh),
    kind: nmos ? 'NMOS' : 'PMOS',
    on,
    explain: nmos
      ? (on ? 'NMOS conducts when the gate is high.' : 'NMOS is off when the gate is low.')
      : (on ? 'PMOS conducts when the gate is low.' : 'PMOS is off when the gate is high.')
  };
}

export function scaleRatio(a, b) {
  return a / b;
}

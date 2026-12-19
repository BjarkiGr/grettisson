export type VizMode = 'die' | 'exploded' | 'thermal' | 'signals';

export const VIZ_MODES: Array<{ id: VizMode; label: string; hint: string }> = [
  { id: 'die', label: 'Die', hint: 'Product shot' },
  { id: 'exploded', label: 'Exploded', hint: 'Layer separation' },
  { id: 'thermal', label: 'Thermal', hint: 'Activity as heat' },
  { id: 'signals', label: 'Signals', hint: 'Pathway emphasis' }
];

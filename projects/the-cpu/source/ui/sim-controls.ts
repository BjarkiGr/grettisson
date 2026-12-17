import type { SimControls, SimSpeed, Simulator } from '../sim';
import { WORKLOADS, workloadById } from '../sim/workloads';

export interface SimControlsApi {
  sync: (controls: SimControls, cycle: number, retired: number) => void;
}

export function bindSimControls(sim: Simulator): SimControlsApi {
  const playBtn = document.getElementById('btn-play') as HTMLButtonElement | null;
  const stepBtn = document.getElementById('btn-step') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('btn-sim-reset') as HTMLButtonElement | null;
  const speedSel = document.getElementById('sim-speed') as HTMLSelectElement | null;
  const workloadSel = document.getElementById('sim-workload') as HTMLSelectElement | null;
  const cycleEl = document.getElementById('sim-cycle');
  const retiredEl = document.getElementById('sim-retired');

  if (workloadSel && workloadSel.options.length === 0) {
    for (const w of WORKLOADS) {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = w.label;
      opt.title = w.blurb;
      workloadSel.appendChild(opt);
    }
    workloadSel.value = sim.workloadId;
  }

  playBtn?.addEventListener('click', () => {
    sim.setPlaying(!sim.controls.playing);
    sync(sim.controls, sim.cycle, totalRetired(sim));
  });

  stepBtn?.addEventListener('click', () => {
    sim.setPlaying(false);
    sim.step(1);
    sync(sim.controls, sim.cycle, totalRetired(sim));
  });

  resetBtn?.addEventListener('click', () => {
    const w = workloadById(sim.workloadId);
    sim.loadWorkload(w.id, w.program);
    sim.setPlaying(true);
    sync(sim.controls, sim.cycle, totalRetired(sim));
  });

  speedSel?.addEventListener('change', () => {
    const v = Number(speedSel.value) as SimSpeed;
    sim.setSpeed(v);
  });

  workloadSel?.addEventListener('change', () => {
    const w = workloadById(workloadSel.value);
    sim.loadWorkload(w.id, w.program);
    sim.setPlaying(true);
    sync(sim.controls, sim.cycle, totalRetired(sim));
  });

  function sync(controls: SimControls, cycle: number, retired: number): void {
    if (playBtn) playBtn.textContent = controls.playing ? 'Pause' : 'Play';
    if (cycleEl) cycleEl.textContent = String(cycle);
    if (retiredEl) retiredEl.textContent = String(retired);
    if (speedSel && String(controls.speed) !== speedSel.value) {
      speedSel.value = String(controls.speed);
    }
    if (workloadSel && workloadSel.value !== sim.workloadId) {
      workloadSel.value = sim.workloadId;
    }
  }

  sync(sim.controls, sim.cycle, 0);
  return { sync };
}

function totalRetired(sim: Simulator): number {
  return sim.cores.reduce((n, c) => n + c.retired, 0);
}

import type { SimControls, SimSpeed, Simulator } from '../sim';

export interface SimControlsApi {
  sync: (controls: SimControls, cycle: number, retired: number) => void;
}

export function bindSimControls(sim: Simulator): SimControlsApi {
  const playBtn = document.getElementById('btn-play') as HTMLButtonElement | null;
  const stepBtn = document.getElementById('btn-step') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('btn-sim-reset') as HTMLButtonElement | null;
  const speedSel = document.getElementById('sim-speed') as HTMLSelectElement | null;
  const cycleEl = document.getElementById('sim-cycle');
  const retiredEl = document.getElementById('sim-retired');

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
    sim.reset();
    sim.setPlaying(true);
    sync(sim.controls, sim.cycle, totalRetired(sim));
  });

  speedSel?.addEventListener('change', () => {
    const v = Number(speedSel.value) as SimSpeed;
    sim.setSpeed(v);
  });

  function sync(controls: SimControls, cycle: number, retired: number): void {
    if (playBtn) playBtn.textContent = controls.playing ? 'Pause' : 'Play';
    if (cycleEl) cycleEl.textContent = String(cycle);
    if (retiredEl) retiredEl.textContent = String(retired);
    if (speedSel && String(controls.speed) !== speedSel.value) {
      speedSel.value = String(controls.speed);
    }
  }

  sync(sim.controls, sim.cycle, 0);
  return { sync };
}

function totalRetired(sim: Simulator): number {
  return sim.cores.reduce((n, c) => n + c.retired, 0);
}

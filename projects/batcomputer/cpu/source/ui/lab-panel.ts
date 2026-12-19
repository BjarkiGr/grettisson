import type { Simulator } from '../sim/engine';
import type { LabRuntime } from '../lab/runtime';

export function bindLabPanel(sim: Simulator, lab: LabRuntime): { sync: () => void } {
  const panel = document.getElementById('lab-panel');
  const openBtn = document.getElementById('btn-lab');
  const closeBtn = document.getElementById('lab-close');
  const status = document.getElementById('lab-status');
  const result = document.getElementById('lab-result');
  const breakdown = document.getElementById('lab-breakdown');
  const log = document.getElementById('lab-log');
  const learn = document.getElementById('lab-learn');
  const cores = document.getElementById('lab-cores');
  const telemetry = document.getElementById('lab-telemetry');
  let lastRetired = 0;
  let lastTime = performance.now();
  let ips = 0;

  openBtn?.addEventListener('click', () => {
    if (panel) panel.hidden = !panel.hidden;
  });
  closeBtn?.addEventListener('click', () => {
    if (panel) panel.hidden = true;
  });

  document.getElementById('lab-run-arith')?.addEventListener('click', () => {
    const left = num('lab-a', 25);
    const right = num('lab-b', 17);
    const op = (document.getElementById('lab-op') as HTMLSelectElement | null)?.value ?? '+';
    lab.runArithmetic(op, left, right);
  });
  document.getElementById('lab-run-sum')?.addEventListener('click', () => {
    lab.runSum(num('lab-sum-start', 1), num('lab-sum-end', 64), num('lab-sum-cores', 16));
  });
  document.getElementById('lab-run-prime')?.addEventListener('click', () => {
    lab.runPrimes(num('lab-prime-start', 2), num('lab-prime-end', 40), num('lab-prime-cores', 8));
  });
  document.getElementById('lab-run-fib')?.addEventListener('click', () => {
    lab.runFib(num('lab-fib', 10));
  });
  document.getElementById('lab-run-matrix')?.addEventListener('click', () => {
    lab.runMatrix(num('lab-m-rows', 2), num('lab-m-inner', 3), num('lab-m-cols', 2));
  });
  document.getElementById('lab-play')?.addEventListener('click', () => sim.setPlaying(true));
  document.getElementById('lab-pause')?.addEventListener('click', () => sim.setPlaying(false));
  document.getElementById('lab-step')?.addEventListener('click', () => {
    sim.setPlaying(false);
    sim.step(1);
  });
  document.getElementById('lab-reset')?.addEventListener('click', () => {
    lab.stop();
    sim.reset();
    sim.setPlaying(false);
  });
  document.getElementById('lab-run-expr')?.addEventListener('click', () => {
    const source = (document.getElementById('lab-expr') as HTMLInputElement | null)?.value ?? '';
    try {
      lab.runExpression(source);
    } catch (err) {
      if (status) status.textContent = err instanceof Error ? err.message : 'Could not parse that expression';
    }
  });
  document.getElementById('sim-workload')?.addEventListener('change', () => lab.stop());
  document.getElementById('btn-sim-reset')?.addEventListener('click', () => lab.stop());
  document.getElementById('lab-learn-toggle')?.addEventListener('click', () => {
    const box = document.getElementById('lab-learn-box');
    if (box) box.hidden = !box.hidden;
  });

  function sync(): void {
    const snap = sim.snapshot();
    const now = performance.now();
    const dt = Math.max(0.001, (now - lastTime) / 1000);
    if (now - lastTime > 400) {
      ips = Math.max(0, (snap.stats.retired - lastRetired) / dt);
      lastRetired = snap.stats.retired;
      lastTime = now;
    }
    if (status && lab.state.status) status.textContent = `${lab.state.title || 'Lab'} · ${lab.state.status}`;
    if (result) result.textContent = lab.state.result ? `Result: ${lab.state.result}` : '';
    if (breakdown) breakdown.textContent = lab.state.breakdown.join(' ');
    if (learn) learn.textContent = lab.state.learn;
    if (log) log.textContent = lab.state.log.slice(-12).join('\n');
    if (cores) {
      cores.replaceChildren();
      snap.cores.forEach((core) => {
        const row = document.createElement('div');
        const mood = lab.active ? lab.coreMood(core.id) : core.halted ? 'Idle' : 'Executing';
        const task = lab.state.tasks.find((t) => t.core === core.id && t.status !== 'queued');
        row.className = 'lab-core';
        row.textContent = `Core ${core.id} · ${mood}${task ? ` · ${task.title}` : ''}`;
        cores.append(row);
      });
    }
    if (telemetry) {
      const busy = snap.cores.filter((c) => !c.halted).length;
      const hits = snap.stats.l1dHits + snap.stats.l1iHits + snap.stats.l3Hits;
      const misses = snap.stats.l1dMisses + snap.stats.l1iMisses + snap.stats.l3Misses;
      telemetry.textContent = [
        `cycle ${snap.cycle}`,
        `retired ${snap.stats.retired}`,
        `ips ${ips.toFixed(1)}`,
        `cores busy ${busy}/${snap.cores.length}`,
        `utilisation ${Math.round((busy / Math.max(1, snap.cores.length)) * 100)}%`,
        `sim time ${snap.cycle} cycles`,
        `cache hits ${hits}`,
        `misses ${misses}`,
        `memory writes ${snap.dramWrites}`,
        `tasks ${lab.state.completedTasks} done · ${lab.state.activeTasks} active`
      ].join(' · ');
    }
  }

  return { sync };
}

function num(id: string, fallback: number): number {
  const el = document.getElementById(id) as HTMLInputElement | null;
  const n = Number(el?.value);
  return Number.isFinite(n) ? n : fallback;
}

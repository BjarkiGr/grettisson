import type { SimSnapshot } from '../sim';

function hitRate(hits: number, misses: number): string {
  const t = hits + misses;
  if (t === 0) return '—';
  return `${((hits / t) * 100).toFixed(0)}%`;
}

export interface StatsApi {
  sync: (snap: SimSnapshot) => void;
}

/** Compact live stats — not a dashboard wall. */
export function bindStats(): StatsApi {
  const ipc = document.getElementById('stat-ipc');
  const l1i = document.getElementById('stat-l1i');
  const l1d = document.getElementById('stat-l1d');
  const l3 = document.getElementById('stat-l3');
  const workload = document.getElementById('stat-workload');

  return {
    sync(snap) {
      const s = snap.stats;
      if (ipc) ipc.textContent = s.ipc.toFixed(2);
      if (l1i) l1i.textContent = hitRate(s.l1iHits, s.l1iMisses);
      if (l1d) l1d.textContent = hitRate(s.l1dHits, s.l1dMisses);
      if (l3) l3.textContent = hitRate(s.l3Hits, s.l3Misses);
      if (workload) workload.textContent = s.workloadId;
    }
  };
}

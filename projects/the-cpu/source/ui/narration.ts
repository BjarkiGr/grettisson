import type { SimEvent, SimSnapshot } from '../sim';

export interface NarrationApi {
  sync: (snap: SimSnapshot, focusCore: number | null) => void;
  hide: () => void;
}

const HOLD_MS = 900;

function pickEvent(events: SimEvent[], focusCore: number | null): SimEvent | null {
  const pool = focusCore === null ? events : events.filter((e) => e.coreId === focusCore);
  const rank = (e: SimEvent): number => {
    switch (e.stage) {
      case 'execute':
        return 5;
      case 'memory':
        return 4;
      case 'writeback':
      case 'retire':
        return 3;
      case 'decode':
        return 2;
      default:
        return 1;
    }
  };
  let best: SimEvent | null = null;
  for (const e of pool) {
    if (!best || rank(e) >= rank(best)) best = e;
  }
  return best;
}

/** Live sentence about what the silicon is doing this cycle. */
export function bindNarration(): NarrationApi {
  const el = document.getElementById('narration');
  const kicker = document.getElementById('narration-kicker');
  const body = document.getElementById('narration-body');
  const payload = document.getElementById('narration-payload');
  let lastText = '';
  let lastAt = 0;

  return {
    sync(snap, focusCore) {
      if (!el || !kicker || !body || !payload) return;
      const event = pickEvent(snap.events, focusCore);
      const core = snap.cores[focusCore ?? event?.coreId ?? 0];
      const text = event?.explain ?? core?.lastExplain ?? '';
      if (!text) {
        el.hidden = true;
        return;
      }
      document.getElementById('hint')?.classList.remove('visible');
      const now = performance.now();
      if (text !== lastText && now - lastAt < HOLD_MS && lastText) {
        el.hidden = false;
        return;
      }
      lastText = text;
      lastAt = now;
      el.hidden = false;
      const who = event ? `Core ${event.coreId}` : core ? `Core ${core.id}` : 'CPU';
      kicker.textContent = `${who} · cycle ${snap.cycle}`;
      body.textContent = text;
      payload.textContent = event?.payload ?? core?.blockPayload.core ?? '';
    },
    hide() {
      if (el) el.hidden = true;
    }
  };
}

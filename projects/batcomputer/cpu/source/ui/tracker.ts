import { encodeLabel, shortPayload, type CoreSnapshot, type InFlightOp } from '../sim';

export interface TrackerApi {
  show: (core: CoreSnapshot | null, followedOpId: number | null) => void;
  clear: () => void;
}

function row(op: InFlightOp, followed: boolean): string {
  const cls = followed ? ' class="followed"' : '';
  return `<li${cls}><span class="stage">${op.stage}</span><span class="insn">${encodeLabel(op.insn)}</span><span class="pc">${shortPayload(op)}</span></li>`;
}

/** In-flight instruction list for the selected / followed core. */
export function bindTracker(): TrackerApi {
  const el = document.getElementById('tracker');
  const title = document.getElementById('tracker-title');
  const list = document.getElementById('tracker-list');
  const meta = document.getElementById('tracker-meta');

  return {
    show(core, followedOpId) {
      if (!el || !title || !list || !meta) return;
      if (!core) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      title.textContent = `Core ${core.id} pipeline`;
      const regs = [1, 2, 3, 4, 5, 6]
        .map((i) => `r${i}=${core.regs[i] ?? 0}`)
        .join('  ');
      meta.textContent = core.halted
        ? `halted · retired ${core.retired} · ${regs}`
        : `PC ${core.pc} · retired ${core.retired}` +
          (core.lastRetired ? ` · ${core.lastRetired}` : '') +
          ` · ${regs}`;
      list.innerHTML = core.inFlight.length
        ? core.inFlight.map((op) => row(op, op.id === followedOpId)).join('')
        : '<li class="empty">pipeline empty</li>';
    },
    clear() {
      if (el) el.hidden = true;
    }
  };
}

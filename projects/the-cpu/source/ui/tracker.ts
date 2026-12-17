import { encodeLabel, type CoreSnapshot, type InFlightOp } from '../sim';

export interface TrackerApi {
  show: (core: CoreSnapshot | null, followedOpId: number | null) => void;
  clear: () => void;
}

function row(op: InFlightOp, followed: boolean): string {
  const cls = followed ? ' class="followed"' : '';
  return `<li${cls}><span class="stage">${op.stage}</span><span class="insn">${encodeLabel(op.insn)}</span><span class="pc">@${op.pc}</span></li>`;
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
      meta.textContent = core.halted
        ? `halted · retired ${core.retired}`
        : `PC ${core.pc} · retired ${core.retired}` + (core.lastRetired ? ` · ${core.lastRetired}` : '');
      list.innerHTML = core.inFlight.length
        ? core.inFlight.map((op) => row(op, op.id === followedOpId)).join('')
        : '<li class="empty">pipeline empty</li>';
    },
    clear() {
      if (el) el.hidden = true;
    }
  };
}

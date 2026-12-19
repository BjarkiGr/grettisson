import type { ArchNode } from '../arch/types';

export interface InspectorApi {
  show: (node: ArchNode | null, live?: string | null) => void;
  clear: () => void;
}

/** Minimal premium readout — name + one line. Not a dashboard. */
export function bindInspector(): InspectorApi {
  const el = document.getElementById('inspector');
  const title = document.getElementById('inspector-title');
  const body = document.getElementById('inspector-body');
  const role = document.getElementById('inspector-role');

  return {
    show(node, live) {
      if (!el || !title || !body || !role) return;
      if (!node) {
        el.hidden = true;
        return;
      }
      title.textContent = node.label;
      role.textContent = node.role;
      body.textContent = live ? `${node.description} ${live}` : node.description;
      el.hidden = false;
    },
    clear() {
      if (!el) return;
      el.hidden = true;
    }
  };
}

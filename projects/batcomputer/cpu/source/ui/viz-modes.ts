import { VIZ_MODES, type VizMode } from '../modes/viz-mode';

export interface VizModeApi {
  set: (mode: VizMode) => void;
  onChange: (cb: (mode: VizMode) => void) => void;
}

export function bindVizModes(initial: VizMode = 'die'): VizModeApi {
  const root = document.getElementById('viz-modes');
  let current = initial;
  let changeCb: ((mode: VizMode) => void) | null = null;

  if (root) {
    root.innerHTML = VIZ_MODES.map(
      (m) =>
        `<button type="button" class="ghost viz-mode-btn${m.id === initial ? ' active' : ''}" data-mode="${m.id}" title="${m.hint}">${m.label}</button>`
    ).join('');

    root.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement).closest('[data-mode]') as HTMLElement | null;
      if (!btn?.dataset.mode) return;
      const mode = btn.dataset.mode as VizMode;
      current = mode;
      root.querySelectorAll('.viz-mode-btn').forEach((el) => {
        el.classList.toggle('active', (el as HTMLElement).dataset.mode === mode);
      });
      changeCb?.(mode);
    });
  }

  return {
    set(mode) {
      current = mode;
      root?.querySelectorAll('.viz-mode-btn').forEach((el) => {
        el.classList.toggle('active', (el as HTMLElement).dataset.mode === mode);
      });
      changeCb?.(mode);
    },
    onChange(cb) {
      changeCb = cb;
      void current;
    }
  };
}

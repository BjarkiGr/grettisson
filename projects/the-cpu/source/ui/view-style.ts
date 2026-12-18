import type { ViewStyle } from '../theme';

export interface ViewStyleApi {
  set: (style: ViewStyle) => void;
  get: () => ViewStyle;
  onChange: (cb: (style: ViewStyle) => void) => void;
}

export function bindViewStyle(initial: ViewStyle = 'floorplan'): ViewStyleApi {
  const root = document.getElementById('view-style');
  let current = initial;
  let changeCb: ((style: ViewStyle) => void) | null = null;

  const styles: Array<{ id: ViewStyle; label: string; hint: string }> = [
    { id: 'floorplan', label: 'Floorplan', hint: 'Orthographic top-down architectural plan' },
    { id: 'cinematic', label: '3D', hint: 'Cinematic product shot' }
  ];

  if (root) {
    root.innerHTML = styles
      .map(
        (s) =>
          `<button type="button" class="ghost view-style-btn${s.id === initial ? ' active' : ''}" data-view="${s.id}" title="${s.hint}">${s.label}</button>`
      )
      .join('');

    root.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement).closest('[data-view]') as HTMLElement | null;
      if (!btn?.dataset.view) return;
      const style = btn.dataset.view as ViewStyle;
      current = style;
      root.querySelectorAll('.view-style-btn').forEach((el) => {
        el.classList.toggle('active', (el as HTMLElement).dataset.view === style);
      });
      changeCb?.(style);
    });
  }

  return {
    set(style) {
      current = style;
      root?.querySelectorAll('.view-style-btn').forEach((el) => {
        el.classList.toggle('active', (el as HTMLElement).dataset.view === style);
      });
      changeCb?.(style);
    },
    get() {
      return current;
    },
    onChange(cb) {
      changeCb = cb;
    }
  };
}

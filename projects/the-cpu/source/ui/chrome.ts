export interface ChromeApi {
  show: () => void;
  setSkipVisible: (visible: boolean) => void;
  setHintVisible: (visible: boolean) => void;
  onSkip: (cb: () => void) => void;
  onReset: (cb: () => void) => void;
}

export function bindChrome(): ChromeApi {
  const chrome = document.getElementById('chrome');
  const skipBtn = document.getElementById('btn-skip') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  const hint = document.getElementById('hint');

  let skipCb: (() => void) | null = null;
  let resetCb: (() => void) | null = null;

  skipBtn?.addEventListener('click', () => skipCb?.());
  resetBtn?.addEventListener('click', () => resetCb?.());

  return {
    show() {
      chrome?.classList.add('visible');
    },
    setSkipVisible(visible: boolean) {
      if (!skipBtn) return;
      skipBtn.hidden = !visible;
    },
    setHintVisible(visible: boolean) {
      hint?.classList.toggle('visible', visible);
    },
    onSkip(cb) {
      skipCb = cb;
    },
    onReset(cb) {
      resetCb = cb;
    }
  };
}

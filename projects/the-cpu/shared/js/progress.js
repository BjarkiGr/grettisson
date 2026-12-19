const KEY = 'cpu-museum-progress';

export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveProgress(patch) {
  const next = { ...loadProgress(), ...patch, updated: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function markLab(id, detail = {}) {
  const current = loadProgress();
  const labs = { ...(current.labs || {}) };
  labs[id] = { done: true, at: Date.now(), ...detail };
  return saveProgress({ labs });
}

export function labDone(id) {
  return Boolean(loadProgress().labs?.[id]?.done);
}

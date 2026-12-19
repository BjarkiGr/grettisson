/** Shared simulation event bus. Visuals subscribe; engines emit. */

export const EVENTS = {
  INSTRUCTION_FETCHED: 'instruction_fetched',
  MEMORY_READ: 'memory_read',
  MEMORY_WRITTEN: 'memory_written',
  CALCULATION_STARTED: 'calculation_started',
  CALCULATION_COMPLETED: 'calculation_completed',
  DATA_TRANSFERRED: 'data_transferred',
  COMPONENT_ACTIVATED: 'component_activated',
  COMPONENT_DEACTIVATED: 'component_deactivated',
  SIGNAL_CHANGED: 'signal_changed',
  CACHE_HIT: 'cache_hit',
  CACHE_MISS: 'cache_miss',
  RESET: 'reset'
};

export function createBus() {
  const listeners = new Map();
  const history = [];

  function on(type, fn) {
    const list = listeners.get(type) || [];
    list.push(fn);
    listeners.set(type, list);
    return () => {
      listeners.set(type, (listeners.get(type) || []).filter((item) => item !== fn));
    };
  }

  function emit(type, detail = {}) {
    const event = { type, t: history.length, ...detail };
    history.push(event);
    for (const fn of listeners.get(type) || []) fn(event);
    for (const fn of listeners.get('*') || []) fn(event);
    return event;
  }

  function clear() {
    history.length = 0;
  }

  return { on, emit, clear, history };
}

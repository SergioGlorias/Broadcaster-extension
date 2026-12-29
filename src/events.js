// Tab-local notifications. No network traffic or DOM events.
(() => {
  'use strict';
  const lbt = (window.__lbt ??= {});
  const listeners = new Map();

  function off(name, fn) {
    const group = listeners.get(name);
    if (!group) return;
    group.delete(fn);
    if (!group.size) listeners.delete(name);
  }

  lbt.events = {
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => off(name, fn);
    },
    off,
    emit(name, data) {
      for (const fn of [...(listeners.get(name) || [])]) {
        try {
          fn(data);
        } catch (error) {
          console.error('[Lichess Broadcaster Tools]', name, error);
        }
      }
    },
  };
})();

// Centralised application state + tiny event bus (with cross-tab sync via BroadcastChannel).
let channel = null;
try {
  channel = new BroadcastChannel('pis-connect');
  channel.onmessage = (e) => { const { ev, data } = e.data || {}; if (ev) bus.emit(ev, data, true); };
} catch { /* BroadcastChannel unsupported */ }

const listeners = {};
export const bus = {
  on(ev, fn) { (listeners[ev] ||= new Set()).add(fn); return () => listeners[ev].delete(fn); },
  emit(ev, data, local = false) {
    listeners[ev]?.forEach((f) => { try { f(data, local); } catch (e) { console.error(e); } });
    if (!local && channel) { try { channel.postMessage({ ev, data }); } catch { /* ignore */ } }
  }
};

const subs = new Set();
export const state = { user: null, unread: 0, cart: 0, settings: null, pendingRoute: null };
export function setState(patch) { Object.assign(state, patch); subs.forEach((f) => f(state)); }
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
// Per-page view state (filters, search text, tab selections) kept in memory between re-renders.
export const view = {};
// Render hook: set by app.js so feature modules can request a re-render without importing the entry point.
export const hooks = { render: null };
export const refresh = () => hooks.render?.();

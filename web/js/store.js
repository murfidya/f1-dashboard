// Tiny reactive store: set() notifies subscribers whose key changed.
const state = {};
const subs = new Map();

export const store = {
  get: (k) => state[k],
  set(k, v) {
    if (state[k] === v) return;
    state[k] = v;
    (subs.get(k) || []).slice().forEach((fn) => fn(v));
  },
  // returns an unsubscribe function
  subscribe(k, fn) {
    if (!subs.has(k)) subs.set(k, []);
    subs.get(k).push(fn);
    return () => subs.set(k, subs.get(k).filter((f) => f !== fn));
  },
};

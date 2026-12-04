/**
 * Tiny app-wide connection store (no React dependency, so the API client can write to it).
 * - deviceOnline: from NetInfo (native) / navigator.onLine (web)
 * - serverReachable: false after a request fails at the network level, true after any response
 */
type State = { deviceOnline: boolean; serverReachable: boolean };
let state: State = { deviceOnline: true, serverReachable: true };
const subs = new Set<(s: State, prev: State) => void>();

function set(patch: Partial<State>) {
  const prev = state;
  const next = { ...state, ...patch };
  if (next.deviceOnline === prev.deviceOnline && next.serverReachable === prev.serverReachable) return;
  state = next;
  subs.forEach((fn) => fn(state, prev));
}

export const netStatus = {
  get: () => state,
  subscribe(fn: (s: State, prev: State) => void) { subs.add(fn); return () => { subs.delete(fn); }; },
};
export const setDeviceOnline = (deviceOnline: boolean) => set({ deviceOnline });
export const setServerReachable = (serverReachable: boolean) => set({ serverReachable });
/** Usable connection = device online AND the server answered last time. */
export const isConnected = (s: State = state) => s.deviceOnline && s.serverReachable;

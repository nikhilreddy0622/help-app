import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

// By default a published update is only downloaded in the background and shown on the NEXT
// cold start, so most people saw changes a day or two late. Here we check on open and whenever
// the app comes back to the front, download the new version and restart into it straight away.
let busy = false;
let lastCheck = 0;

async function applyLatest() {
  if (busy || __DEV__ || !Updates.isEnabled) return;
  if (Date.now() - lastCheck < 60_000) return;
  busy = true;
  lastCheck = Date.now();
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const res = await Updates.fetchUpdateAsync();
    if (res.isNew) await Updates.reloadAsync();
  } catch {
    // Offline or the update server is slow: try again next time the app opens.
  } finally {
    busy = false;
  }
}

export function useOtaUpdates() {
  useEffect(() => {
    void applyLatest();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void applyLatest(); });
    return () => sub.remove();
  }, []);
}

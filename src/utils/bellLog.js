import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'bellDiagnosticsLog';
const MAX_ENTRIES = 100;

let queue = Promise.resolve();

export function logBellEvent(event, detail) {
  const entry = { ts: Date.now(), event, detail: detail ?? null };
  console.log('[bellLog]', event, detail ?? '');
  queue = queue.then(async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const entries = raw ? JSON.parse(raw) : [];
      entries.push(entry);
      while (entries.length > MAX_ENTRIES) entries.shift();
      await AsyncStorage.setItem(KEY, JSON.stringify(entries));
    } catch (e) {
      // best-effort diagnostics only — never let logging break the bell path
    }
  });
}

export async function readBellLog() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

// The sitting plan and the check-ins, kept like the history (see history.js): in
// AsyncStorage and in a file, both in Android's backup. Reading merges the two copies
// and saving writes the result to both. Check-ins are never taken out of the list.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PLAN, normalizePlan } from './checkIns';
import { runExclusive } from './history';
import { CHECK_INS_FILE, readHistoryFile, writeHistoryFile } from './historyFile';

const KEY = 'checkIns';
const DAMAGED_KEY = 'checkIns.damaged';

const isCheckIn = (c) => c != null && Number.isFinite(c.startedAt) && Number.isFinite(c.updatedAt);

const later = (a, b, changedAt) => ((b[changedAt] ?? 0) >= (a[changedAt] ?? 0) ? b : a);

// The latest version of the plan and of each check-in.
export function mergeCheckIns(a, b) {
  const byStart = new Map(a.checkIns.map((c) => [c.startedAt, c]));
  for (const c of b.checkIns) {
    const known = byStart.get(c.startedAt);
    byStart.set(c.startedAt, known ? later(known, c, 'updatedAt') : c);
  }
  return {
    plan: later(a.plan, b.plan, 'changedAt'),
    checkIns: [...byStart.values()].sort((x, y) => x.startedAt - y.startedAt),
  };
}

const EMPTY = { plan: DEFAULT_PLAN, checkIns: [] };

// A copy that is not `readable` may hold something we could not see, so it must not
// be overwritten.
async function readCopy(read) {
  let raw;
  try {
    raw = await read();
  } catch (e) {
    console.warn('check-ins copy could not be read:', e);
    return { ...EMPTY, readable: false, raw: null };
  }
  if (raw == null) return { ...EMPTY, readable: true, raw };
  try {
    const { plan, checkIns } = JSON.parse(raw);
    const valid = checkIns.filter(isCheckIn);
    const damaged = valid.length !== checkIns.length;
    return { plan: normalizePlan(plan), checkIns: valid, readable: true, raw, damaged };
  } catch (e) {
    console.warn('check-ins copy is damaged:', e);
    return { ...EMPTY, readable: true, raw, damaged: true };
  }
}

const readBoth = () =>
  Promise.all([
    readCopy(() => AsyncStorage.getItem(KEY)),
    readCopy(() => readHistoryFile(CHECK_INS_FILE)),
  ]);

async function writeBoth([store, file], data) {
  const text = JSON.stringify(data);
  const write = async (copy, save) => {
    if (!copy.readable) throw new Error('the copy is unreadable, not overwriting it');
    if (text !== copy.raw) await save();
  };
  const results = await Promise.allSettled([
    write(store, async () => {
      // It may still be recoverable by hand.
      if (store.damaged) await AsyncStorage.setItem(DAMAGED_KEY, store.raw);
      await AsyncStorage.setItem(KEY, text);
    }),
    write(file, () => writeHistoryFile(text, CHECK_INS_FILE)),
  ]);
  results.forEach((r) => {
    if (r.status === 'rejected') console.warn('check-ins copy could not be saved:', r.reason);
  });
  return results.some((r) => r.status === 'fulfilled');
}

export function loadCheckIns() {
  return runExclusive(async () => {
    const copies = await readBoth();
    const data = mergeCheckIns(...copies);
    // Repairs a copy that was lost.
    if (copies.some((c) => c.raw != null)) await writeBoth(copies, data);
    return data;
  });
}

// `saved` is false only when no copy could be written. Calling again is safe.
export function saveCheckIns(data) {
  return runExclusive(async () => {
    const copies = await readBoth();
    const merged = mergeCheckIns(mergeCheckIns(...copies), data);
    return { ...merged, saved: await writeBoth(copies, merged) };
  });
}

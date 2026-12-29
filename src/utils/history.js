import AsyncStorage from '@react-native-async-storage/async-storage';
import { readHistoryFile, writeHistoryFile } from './historyFile';

// The history lives in two places: AsyncStorage (`sessions`, `streak`) and a file.
// Reading merges both, and saving writes the merged result to both, so a session
// is only lost if both copies are lost. Nothing in the app takes sessions out of
// the lists, which is what makes merging safe: one deleted by the user stays, marked
// with `deletedAt`, or the other copy would bring it back.

const SESSIONS_KEY = 'sessions';
const STREAK_KEY = 'streak';
const DAMAGED_KEY = 'sessions.damaged';

// Run one storage operation at a time so two saves can't overwrite each other.
let queue = Promise.resolve();
export function runExclusive(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

function isSession(s) {
  return s != null && typeof s.date === 'string' && typeof s.duration === 'number';
}

// Only sessions added by hand can be deleted. A mark on any other is ignored.
export function isDeleted(s) {
  return s.manual === true && Number.isFinite(s.deletedAt);
}

function sessionKey(s) {
  return `${s.timestamp}|${s.date}|${s.duration}`;
}

// What can be added to or changed in a session that is already saved, each with the
// time it last changed. Merging drops a change to any other field.
export const CHANGEABLE = [
  ['ratings', 'ratedAt'],
  ['log', 'loggedAt'],
];

// Copies of the same session can differ in these. The latest one wins; on a tie,
// the later list.
function withLatest([field, changedAt], sessions, lists) {
  const latest = new Map();
  for (const s of lists.flat()) {
    if (!Number.isFinite(s[changedAt])) continue;
    const known = latest.get(sessionKey(s));
    if (!known || s[changedAt] >= known[changedAt]) latest.set(sessionKey(s), s);
  }
  if (latest.size === 0) return sessions;
  return sessions.map((s) => {
    const changed = latest.get(sessionKey(s));
    return changed ? { ...s, [field]: changed[field], [changedAt]: changed[changedAt] } : s;
  });
}

// Once any copy marks a session as deleted, it stays deleted.
function withDeletions(sessions, lists) {
  const deletedAt = new Map();
  for (const s of lists.flat()) if (isDeleted(s)) deletedAt.set(sessionKey(s), s.deletedAt);
  if (deletedAt.size === 0) return sessions;
  return sessions.map((s) =>
    s.manual && !isDeleted(s) && deletedAt.has(sessionKey(s))
      ? { ...s, deletedAt: deletedAt.get(sessionKey(s)) }
      : s
  );
}

export function mergeSessions(...lists) {
  let merged = [];
  let added = false;
  for (const list of lists) {
    const known = new Set(merged.map(sessionKey));
    const extra = list.filter((s) => !known.has(sessionKey(s)));
    if (merged.length > 0 && extra.length > 0) added = true;
    merged = [...merged, ...extra];
  }
  for (const change of CHANGEABLE) merged = withLatest(change, merged, lists);
  merged = withDeletions(merged, lists);
  if (!added) return merged;
  return merged.sort(
    (a, b) => a.date.localeCompare(b.date) || (a.timestamp ?? 0) - (b.timestamp ?? 0)
  );
}

// `readable: false` means the copy may still hold sessions we could not see, so
// it must not be overwritten. `damaged` means it was read but is not all valid.
async function readCopy(read, pick) {
  let raw;
  try {
    raw = await read();
  } catch (e) {
    console.warn('history copy could not be read:', e);
    return { readable: false, raw: null, sessions: [], longest: 0, damaged: false };
  }
  if (raw == null) return { readable: true, raw, sessions: [], longest: 0, damaged: false };
  try {
    const { sessions, longest } = pick(JSON.parse(raw));
    const valid = sessions.filter(isSession);
    return {
      readable: true,
      raw,
      sessions: valid,
      longest: Number.isFinite(longest) ? longest : 0,
      damaged: valid.length !== sessions.length,
    };
  } catch (e) {
    console.warn('history copy is damaged:', e);
    return { readable: true, raw, sessions: [], longest: 0, damaged: true };
  }
}

async function readStoredStreak() {
  try {
    return JSON.parse(await AsyncStorage.getItem(STREAK_KEY)) ?? {};
  } catch (e) {
    return {};
  }
}

export async function readHistory() {
  const [store, file, streak] = await Promise.all([
    readCopy(
      () => AsyncStorage.getItem(SESSIONS_KEY),
      (sessions) => ({ sessions })
    ),
    readCopy(readHistoryFile, ({ sessions, longest }) => ({ sessions, longest })),
    readStoredStreak(),
  ]);
  return {
    store,
    file,
    storedStreak: streak,
    sessions: mergeSessions(store.sessions, file.sessions),
    longest: Math.max(Number.isFinite(streak.longest) ? streak.longest : 0, file.longest),
  };
}

async function writeStore({ store, storedStreak }, sessions, streak) {
  if (!store.readable) throw new Error('AsyncStorage history is unreadable, not overwriting it');
  const text = JSON.stringify(sessions);
  if (text !== store.raw) {
    // Keep the damaged text: it may still be recoverable by hand.
    if (store.damaged) await AsyncStorage.setItem(DAMAGED_KEY, store.raw);
    await AsyncStorage.setItem(SESSIONS_KEY, text);
  }
  if (streak.current !== storedStreak.current || streak.longest !== storedStreak.longest) {
    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  }
}

async function writeFile({ file }, sessions, streak) {
  if (!file.readable) throw new Error('history file is unreadable, not overwriting it');
  const text = JSON.stringify({ sessions, longest: streak.longest });
  if (text !== file.raw) await writeHistoryFile(text);
}

// Brings both copies up to date. Returns true if at least one of them now holds
// the full history; the other one is repaired on the next load or save.
export async function writeHistory(history, sessions, streak) {
  const results = await Promise.allSettled([
    writeStore(history, sessions, streak),
    writeFile(history, sessions, streak),
  ]);
  results.forEach((r) => {
    if (r.status === 'rejected') console.warn('history copy could not be saved:', r.reason);
  });
  return results.some((r) => r.status === 'fulfilled');
}

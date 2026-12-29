import AsyncStorage from '@react-native-async-storage/async-storage';
import { computeStreakFromSessions } from './streak';
import { todayLocalISO } from './date';
import { isDeleted, mergeSessions, readHistory, runExclusive, writeHistory } from './history';
import { loadCheckIns } from './checkInStorage';
import { normalizeTimers } from './savedTimers';
import { DEFAULT_START_BELL, DEFAULT_END_BELL, resolveBellName } from './bells';

const KEYS = {
  settings: 'settings',
  sessionDefaults: 'sessionDefaults',
  savedTimers: 'savedTimers',
};

const DEFAULT_SETTINGS = {
  prepSeconds: 60,
  meditationTime: 10,
  startBell: DEFAULT_START_BELL,
  endBell: DEFAULT_END_BELL,
};

const DEFAULT_SESSION_DEFAULTS = {
  lastPredefinedId: null,
  lastTimerId: null,
  lastAdded: null, // { startMinutes, duration } of the last session added by hand
};

function migrateSettings(raw) {
  if (!raw) return { ...DEFAULT_SETTINGS };
  const next = { ...DEFAULT_SETTINGS, ...raw };

  // Migrate legacy `prepTime` (minutes) → `prepSeconds`.
  if (raw.prepSeconds == null && typeof raw.prepTime === 'number') {
    next.prepSeconds = Math.max(5, Math.min(600, Math.round(raw.prepTime * 60)));
  }
  delete next.prepTime;

  next.startBell = resolveBellName(next.startBell);
  next.endBell = resolveBellName(next.endBell);

  if (typeof next.meditationTime !== 'number' || next.meditationTime < 1) {
    next.meditationTime = DEFAULT_SETTINGS.meditationTime;
  }
  if (typeof next.prepSeconds !== 'number' || next.prepSeconds < 5) {
    next.prepSeconds = DEFAULT_SETTINGS.prepSeconds;
  }

  return next;
}

// The storage lists also hold the deleted sessions. Everything the app shows or
// counts uses `sessions`, which doesn't.
export function splitDeleted(all) {
  return { sessions: all.filter((s) => !isDeleted(s)), deletedSessions: all.filter(isDeleted) };
}

function streakFor(all, longestKnown) {
  const computed = computeStreakFromSessions(splitDeleted(all).sessions, todayLocalISO());
  return { current: computed.current, longest: Math.max(longestKnown, computed.longest) };
}

export function createSession(durationMinutes) {
  return { date: todayLocalISO(), duration: durationMinutes, timestamp: Date.now() };
}

// Saves `sessions`, deleted ones included, on top of whatever is already stored.
// `saved` is false only when no copy could be written; calling again with the same
// sessions is safe.
export function saveSessions(sessions) {
  return runExclusive(async () => {
    const history = await readHistory();
    const merged = mergeSessions(history.sessions, sessions);
    const streak = streakFor(merged, history.longest);
    const saved = await writeHistory(history, merged, streak);
    return { saved, ...splitDeleted(merged), streak };
  });
}

async function loadHistory() {
  return runExclusive(async () => {
    const history = await readHistory();
    const { sessions } = history;
    const streak = streakFor(sessions, history.longest);
    if (sessions.length > 0) await writeHistory(history, sessions, streak);
    return { ...splitDeleted(sessions), streak };
  });
}

async function readJson(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn(`could not read ${key}:`, e);
    return null;
  }
}

export async function loadStorageData() {
  const [history, checkIns, rawSettings, rawSessionDefaults, rawSavedTimers] = await Promise.all([
    loadHistory(),
    loadCheckIns(),
    readJson(KEYS.settings),
    readJson(KEYS.sessionDefaults),
    readJson(KEYS.savedTimers),
  ]);

  const settings = migrateSettings(rawSettings);

  // Persist migration result so legacy keys are dropped.
  if (rawSettings && JSON.stringify(rawSettings) !== JSON.stringify(settings)) {
    await saveSettings(settings);
  }

  return {
    ...history,
    ...checkIns,
    settings,
    sessionDefaults: { ...DEFAULT_SESSION_DEFAULTS, ...rawSessionDefaults },
    savedTimers: normalizeTimers(rawSavedTimers),
  };
}

export async function saveSettings(settings) {
  try {
    await AsyncStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch (e) {
    console.warn('saveSettings failed:', e);
  }
}

export async function saveSessionDefaults(defaults) {
  try {
    await AsyncStorage.setItem(KEYS.sessionDefaults, JSON.stringify(defaults));
  } catch (e) {
    console.warn('saveSessionDefaults failed:', e);
  }
}

export async function saveSavedTimers(timers) {
  try {
    await AsyncStorage.setItem(KEYS.savedTimers, JSON.stringify(timers));
  } catch (e) {
    console.warn('saveSavedTimers failed:', e);
  }
}

export { DEFAULT_SETTINGS, DEFAULT_SESSION_DEFAULTS };

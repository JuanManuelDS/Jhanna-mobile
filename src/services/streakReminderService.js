import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../store/useAppStore';
import { useLanguageStore } from '../i18n';
import * as notifeeService from './notifeeService';
import { todayLocalISO } from '../utils/date';
import { fillPhrase, phrasesFor, pickPhrase, planReminder } from '../utils/streakReminder';

// Last phrase scheduled: { date, phrase }. Only used to avoid repeating it the next day.
const LAST_PHRASE_KEY = 'streakReminder';

async function readLastPhrase() {
  try {
    return JSON.parse(await AsyncStorage.getItem(LAST_PHRASE_KEY)) ?? {};
  } catch (e) {
    return {};
  }
}

async function choosePhrase({ date, streak }) {
  const last = await readLastPhrase();
  // Already chosen for this evening: keep it, however often the app is opened.
  if (last.date === date && phrasesFor(streak).includes(last.phrase)) return last.phrase;

  const phrase = pickPhrase(streak, last.phrase);
  await AsyncStorage.setItem(LAST_PHRASE_KEY, JSON.stringify({ date, phrase })).catch(() => {});
  return phrase;
}

async function sync() {
  const { hydrated, sessions, activeSession } = useAppStore.getState();
  if (!hydrated || !useLanguageStore.getState().loaded) return;

  if (activeSession || sessions.some((s) => s.date === todayLocalISO())) {
    await notifeeService.dismissStreakReminder();
  }

  // Never interrupt a meditation; the reminder is planned again when it ends.
  const plan = activeSession ? null : planReminder(sessions);
  if (!plan) {
    await notifeeService.cancelStreakReminder();
    return;
  }
  const phrase = await choosePhrase(plan);
  await notifeeService.scheduleStreakReminder({
    body: fillPhrase(phrase, plan.streak),
    timestamp: plan.timestamp,
  });
}

// One at a time, so an older sync can't overwrite the result of a newer one.
let queue = Promise.resolve();
export function syncStreakReminder() {
  queue = queue.then(sync).catch((e) => console.warn('streak reminder sync failed:', e));
  return queue;
}

/**
 * Call once at launch. The app can't run code at 8 PM while closed, so the reminder
 * is scheduled ahead and replaced or cancelled whenever the sessions or the language
 * change.
 */
export function startStreakReminders() {
  const unsubscribe = useAppStore.subscribe((state, prev) => {
    if (
      state.sessions !== prev.sessions ||
      state.hydrated !== prev.hydrated ||
      state.activeSession?.id !== prev.activeSession?.id
    ) {
      syncStreakReminder();
    }
  });
  const unsubscribeLanguage = useLanguageStore.subscribe(syncStreakReminder);
  // Coming back to the app may mean a new day or another time zone.
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') syncStreakReminder();
  });
  syncStreakReminder();

  return () => {
    unsubscribe();
    unsubscribeLanguage();
    appState.remove();
  };
}

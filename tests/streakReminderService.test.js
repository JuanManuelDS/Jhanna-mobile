import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import notifee, { AlarmType } from '@notifee/react-native';
import useAppStore from '../src/store/useAppStore';
import { startStreakReminders, syncStreakReminder } from '../src/services/streakReminderService';
import { offsetDate } from '../src/utils/streak';
import { setLanguage, useLanguageStore } from '../src/i18n';

const TODAY = '2026-12-23';
const run = (days, lastDate) =>
  Array.from({ length: days }, (_, i) => ({
    date: offsetDate(lastDate, -i),
    duration: 10,
    timestamp: i,
  })).reverse();

// What the phone would hold: at most one pending reminder.
let pending;
let stopReminders;

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.setSystemTime(new Date(`${TODAY}T12:00:00`));
  jest.clearAllMocks();
  await AsyncStorage.clear();
  FileSystem.__testHelpers__.clearFiles();
  pending = null;
  notifee.createTriggerNotification.mockImplementation(async (n, trigger) => {
    if (n.id === 'streak-reminder') pending = { body: n.body, ...trigger };
  });
  notifee.cancelTriggerNotification.mockImplementation(async (id) => {
    if (id === 'streak-reminder') pending = null;
  });
  useLanguageStore.setState({ language: 'en', chosen: true, loaded: true });
  useAppStore.setState({ hydrated: false, sessions: [], activeSession: null });
  stopReminders = startStreakReminders();
});

afterEach(() => {
  stopReminders();
  jest.useRealTimers();
});

const hydrateWith = async (sessions) => {
  useAppStore.setState({ hydrated: true, sessions });
  await syncStreakReminder();
};
const time = (iso) => new Date(iso).getTime();

it('does nothing until the sessions are loaded', async () => {
  await syncStreakReminder();
  expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
  expect(notifee.cancelTriggerNotification).not.toHaveBeenCalled();
});

it('does nothing until the language is loaded', async () => {
  useLanguageStore.setState({ loaded: false });
  await hydrateWith(run(6, '2026-12-22'));
  expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
  useLanguageStore.setState({ loaded: true });
  await syncStreakReminder();
  expect(pending).not.toBeNull();
});

it('says the same phrase in the other language as soon as it changes', async () => {
  await hydrateWith(run(15, '2026-12-22'));
  const { phrase } = JSON.parse(await AsyncStorage.getItem('streakReminder'));
  const { body, timestamp } = pending;
  await setLanguage('es');
  await syncStreakReminder();
  expect(pending.body).not.toBe(body);
  expect(pending.body).toMatch(/15 días/);
  expect(pending.timestamp).toBe(timestamp);
  expect(JSON.parse(await AsyncStorage.getItem('streakReminder')).phrase).toBe(phrase);
});

it('replaces a phrase saved by an older version, which kept its text', async () => {
  const old = { date: TODAY, phrase: 'Perfect is the enemy of good. Just sit.' };
  await AsyncStorage.setItem('streakReminder', JSON.stringify(old));
  await hydrateWith(run(6, '2026-12-22'));
  expect(pending.body).toMatch(/\w/);
  expect(JSON.parse(await AsyncStorage.getItem('streakReminder')).phrase).toMatch(/^encouragement\.\d$/);
});

it('schedules tonight at 8 PM with the streak number filled in', async () => {
  await hydrateWith(run(15, '2026-12-22'));
  expect(pending.timestamp).toBe(time(`${TODAY}T20:00:00`));
  expect(pending.body).toMatch(/15/);
  expect(pending.alarmManager.type).toBe(AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE);
});

it('still schedules when exact alarms are not allowed', async () => {
  notifee.getNotificationSettings.mockResolvedValueOnce({ android: { alarm: 0 } });
  notifee.getNotificationSettings.mockResolvedValueOnce({ android: { alarm: 0 } });
  await hydrateWith(run(6, '2026-12-22'));
  expect(pending.alarmManager.type).toBe(AlarmType.SET_AND_ALLOW_WHILE_IDLE);
});

it('moves to tomorrow once a session is saved, and clears a reminder on screen', async () => {
  await hydrateWith(run(6, '2026-12-22'));
  await useAppStore.getState().commitCompletedSession({ durationMinutes: 5 });
  await syncStreakReminder();
  expect(pending.timestamp).toBe(time('2026-12-24T20:00:00'));
  expect(notifee.cancelDisplayedNotification).toHaveBeenCalledWith('streak-reminder');
});

it('is off during a session and back if the session is discarded', async () => {
  await hydrateWith(run(6, '2026-12-22'));
  useAppStore.getState().beginSession({ id: 's1', startedAt: Date.now(), prepSec: 0, medSec: 60 });
  await syncStreakReminder();
  expect(pending).toBeNull();
  useAppStore.getState().clearSession();
  await syncStreakReminder();
  expect(pending.timestamp).toBe(time(`${TODAY}T20:00:00`));
});

it('cancels when there is no streak to protect', async () => {
  await hydrateWith(run(6, '2026-12-22'));
  await hydrateWith(run(6, '2026-12-20'));
  expect(pending).toBeNull();
});

it('keeps the same phrase all day and never repeats it the next evening', async () => {
  await hydrateWith(run(6, '2026-12-22'));
  for (let day = 0; day < 40; day++) {
    const { body } = pending;
    await syncStreakReminder();
    expect(pending.body).toBe(body);

    await useAppStore.getState().commitCompletedSession({ durationMinutes: 5 });
    await syncStreakReminder();
    // Compare without numbers: they change daily even if the phrase doesn't.
    expect(pending.body.replace(/\d+/g, '')).not.toBe(body.replace(/\d+/g, ''));
    jest.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
  }
});

it('plans again when the app comes back to the front', async () => {
  await hydrateWith(run(6, '2026-12-22'));
  notifee.createTriggerNotification.mockClear();
  const [, onChange] = AppState.addEventListener.mock.calls[0];
  onChange('active');
  await syncStreakReminder();
  expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(2);
});

it('never changes saved sessions or streak, even when notifications or storage fail', async () => {
  const saved = JSON.stringify(run(20, '2026-12-22'));
  await AsyncStorage.setItem('sessions', saved);
  await AsyncStorage.setItem('streak', JSON.stringify({ current: 20, longest: 20 }));
  await useAppStore.getState().hydrate();
  await syncStreakReminder();
  expect(pending).not.toBeNull();
  expect(await AsyncStorage.getItem('sessions')).toBe(saved);

  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  notifee.createTriggerNotification.mockRejectedValue(new Error('no notifications'));
  await AsyncStorage.setItem('streakReminder', 'not json');
  const result = await useAppStore.getState().commitCompletedSession({ durationMinutes: 7 });
  await syncStreakReminder();
  expect(result.streak.current).toBe(21);
  const after = JSON.parse(await AsyncStorage.getItem('sessions'));
  expect(after.slice(0, 20)).toEqual(JSON.parse(saved));
  expect(after).toHaveLength(21);
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

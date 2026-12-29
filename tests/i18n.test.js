import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import notifee from '@notifee/react-native';
import en from '../src/i18n/en';
import es from '../src/i18n/es';
import { getStrings, loadLanguage, setLanguage, useLanguageStore } from '../src/i18n';
import { setupChannels } from '../src/services/notifeeService';
import useAppStore from '../src/store/useAppStore';
import { HISTORY_FILE } from '../src/utils/historyFile';
import { getMonthScores, getReview, groupByMonth } from '../src/utils/insights';
import { getPatterns } from '../src/utils/patterns';

const { phoneLanguage } = jest.requireActual('../src/i18n/phoneLanguage');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  FileSystem.__testHelpers__.clearFiles();
  useLanguageStore.setState({ language: 'en', chosen: false, loaded: false });
});

// Every text as [path, value], where a value is a string, a function or null.
function leaves(node, path = []) {
  if (node === null || typeof node !== 'object') return [[path.join('.'), node]];
  return Object.entries(node).flatMap(([key, value]) => leaves(value, [...path, key]));
}

describe('texts', () => {
  const english = new Map(leaves(en));
  const spanish = new Map(leaves(es));

  it('are the same ones in both languages', () => {
    expect([...spanish.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [path, text] of english) {
      if (text === null || spanish.get(path) === null) continue;
      expect([path, typeof spanish.get(path)]).toEqual([path, typeof text]);
      if (typeof text === 'string') expect([path, spanish.get(path).length > 0]).toEqual([path, text.length > 0]);
    }
  });

  it('give the iOS time picker a region with the hours the app shows', () => {
    for (const { format } of [en, es]) {
      const { hour12 } = new Intl.DateTimeFormat(format.locale, { hour: 'numeric' }).resolvedOptions();
      expect(hour12).toBe(!format.is24Hour);
    }
  });

  it('take the same values', () => {
    for (const [path, text] of english) {
      if (typeof text !== 'function' || path === 'home.dayStreak') continue;
      expect([path, spanish.get(path).length]).toEqual([path, text.length]);
    }
  });

  it('put the streak number in the same reminders', () => {
    const holes = (text) => (text.match(/\{n(\+1)?\}/g) ?? []).sort();
    for (const [path, text] of english) {
      if (path.startsWith('reminders.')) expect(holes(spanish.get(path))).toEqual(holes(text));
    }
  });
});

describe('phoneLanguage', () => {
  afterEach(() => jest.restoreAllMocks());
  it.each([
    ['es', 'es'],
    ['es-AR', 'es'],
    ['es-419', 'es'],
    ['en-GB', 'en'],
    ['fr-FR', 'en'],
    ['est', 'en'], // Estonian in its long form
  ])('%s gives %s', (locale, expected) => {
    jest.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ locale }) });
    expect(phoneLanguage()).toBe(expected);
  });

  it('falls back to English', () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl');
    });
    expect(phoneLanguage()).toBe('en');
  });
});

describe('the chosen language', () => {
  it('stays on the phone’s until one is chosen', async () => {
    useLanguageStore.setState({ language: 'es' });
    await loadLanguage();
    expect(useLanguageStore.getState()).toEqual({ language: 'es', chosen: false, loaded: true });
  });

  it('is remembered', async () => {
    await setLanguage('es');
    useLanguageStore.setState({ language: 'en', chosen: false });
    await loadLanguage();
    expect(useLanguageStore.getState()).toEqual({ language: 'es', chosen: true, loaded: true });
    expect(getStrings()).toBe(es);
  });

  it('is asked again if what is stored makes no sense or can’t be read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.setItem('language', 'fr');
    await loadLanguage();
    expect(useLanguageStore.getState()).toEqual({ language: 'en', chosen: false, loaded: true });

    AsyncStorage.getItem.mockRejectedValueOnce(new Error('broken'));
    await loadLanguage();
    expect(useLanguageStore.getState()).toEqual({ language: 'en', chosen: false, loaded: true });
    warn.mockRestore();
  });

  it('still applies when it can’t be saved', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    AsyncStorage.setItem.mockRejectedValueOnce(new Error('full'));
    await setLanguage('es');
    expect(getStrings()).toBe(es);
    warn.mockRestore();
  });

  it('renames the notification channels and keeps their ids', async () => {
    const channels = () => notifee.createChannel.mock.calls.map(([c]) => c);
    await setupChannels();
    const before = channels();
    notifee.createChannel.mockClear();
    await setLanguage('es');
    await setupChannels();
    const strip = ({ name, ...rest }) => rest;
    expect(channels().map(strip)).toEqual(before.map(strip));
    expect(channels().map((c) => c.name)).toContain('Campana – Aguda');
    expect(before.map((c) => c.name)).toContain('Bell – Sharp');
  });
});

// Losing sessions is the one unacceptable bug in this app.
describe('sessions', () => {
  const HISTORY = [
    { date: '2026-12-20', duration: 30, timestamp: 1000, ratings: { focus: 4, body: 3 }, ratedAt: 1100 },
    { date: '2026-12-21', duration: 45, timestamp: 2000, manual: true },
    { date: '2026-12-22', duration: 20, timestamp: 3000, manual: true, deletedAt: 3100 },
    { date: '2026-12-22', duration: 60, timestamp: 4000, ratings: { focus: 7, outOf: 10 }, ratedAt: 4100 },
  ];
  const stored = async () => ({
    sessions: await AsyncStorage.getItem('sessions'),
    streak: await AsyncStorage.getItem('streak'),
    settings: await AsyncStorage.getItem('settings'),
    savedTimers: await AsyncStorage.getItem('savedTimers'),
    file: await FileSystem.readAsStringAsync(HISTORY_FILE),
  });

  beforeEach(async () => {
    await AsyncStorage.setItem('sessions', JSON.stringify(HISTORY));
    await AsyncStorage.setItem('streak', JSON.stringify({ current: 0, longest: 9 }));
    await AsyncStorage.setItem('settings', JSON.stringify({ prepSeconds: 60, meditationTime: 10, startBell: 'Aguda', endBell: 'None' }));
    await AsyncStorage.setItem('savedTimers', JSON.stringify([
      { id: 'timer-1', name: 'Morning', prepSeconds: 60, meditationTime: 60, startBell: 'Suave', endBell: 'Grave' },
    ]));
    await useAppStore.getState().hydrate();
  });

  it('are not touched by loading, choosing or changing the language', async () => {
    const before = await stored();
    const { sessions, deletedSessions } = useAppStore.getState();
    expect(sessions).toHaveLength(3);
    AsyncStorage.setItem.mockClear();
    FileSystem.writeAsStringAsync.mockClear();

    await loadLanguage();
    for (const language of ['es', 'en', 'es']) await setLanguage(language);

    expect(await stored()).toEqual(before);
    expect(useAppStore.getState().sessions).toBe(sessions);
    expect(useAppStore.getState().deletedSessions).toBe(deletedSessions);
    expect(new Set(AsyncStorage.setItem.mock.calls.map(([key]) => key))).toEqual(new Set(['language']));
    expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
    expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
  });

  it('survive opening the app again in the other language', async () => {
    const before = await stored();
    await setLanguage('es');
    useAppStore.setState({ sessions: [], deletedSessions: [], savedTimers: [] });
    await Promise.all([loadLanguage(), useAppStore.getState().hydrate()]);
    expect(useAppStore.getState().sessions).toHaveLength(3);
    expect(useAppStore.getState().savedTimers[0]).toMatchObject({ name: 'Morning', startBell: 'Suave' });
    expect(await stored()).toEqual(before);
  });

  it('are saved exactly the same way in both languages', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1766500000000);
    const saveOneIn = async (language) => {
      await setLanguage(language);
      useAppStore.setState({ sessions: [], deletedSessions: [] });
      await AsyncStorage.setItem('sessions', '[]');
      FileSystem.__testHelpers__.clearFiles();
      const { saved, timestamp } = await useAppStore.getState().commitCompletedSession({ durationMinutes: 27 });
      expect(saved).toBe(true);
      await useAppStore.getState().rateSession(timestamp, { focus: 4, metta: 2 });
      await useAppStore.getState().addSession({ date: '2026-12-01', startMinutes: 1170, duration: 45 });
      return stored();
    };
    expect(await saveOneIn('es')).toEqual(await saveOneIn('en'));
    Date.now.mockRestore();
  });
});

describe('Spanish', () => {
  const TODAY = '2026-12-23'; // a Wednesday
  const session = (date, duration, hour = 7, ratings) => {
    const start = new Date(`${date}T00:00:00`);
    start.setHours(hour);
    const timestamp = start.getTime() + duration * 60000;
    return { date, duration, timestamp, ...(ratings && { ratings, ratedAt: 1 }) };
  };
  const at = (hour, minute) => new Date(2026, 11, 23, hour, minute);

  // Times have spaces that don't break. Here they are compared as normal ones.
  const plain = (value) => JSON.parse(JSON.stringify(value).replaceAll('\u00a0', ' '));

  beforeEach(() => useLanguageStore.setState({ language: 'es' }));

  it('writes dates, times and numbers its own way', () => {
    const { format, manual } = es;
    expect(format.longDay(at(7, 5))).toBe('Miércoles, 23 de diciembre');
    expect(format.weekdayDay(at(7, 5))).toBe('Mié 23 dic');
    expect(format.time(at(19, 5))).toBe('19:05');
    expect(format.time(at(0, 0))).toBe('0:00');
    expect(format.mins(75)).toBe('1\u00a0h\u00a015\u00a0min');
    expect(format.score(3.25)).toMatch(/^3,[23]$/);
    expect(manual.endedAt('1:15')).toBe('Terminó a la 1:15');
    expect(manual.endedAt('13:15')).toBe('Terminó a las 13:15');
  });

  it('greets by the Spanish hours', () => {
    expect([11, 12, 19, 20].map(es.home.greeting)).toEqual([
      'Buenos días,', 'Buenas tardes,', 'Buenas tardes,', 'Buenas noches,',
    ]);
  });

  it('sums up a week', () => {
    const review = plain(getReview('week', [
      session('2026-12-15', 30), session('2026-12-21', 30), session('2026-12-22', 40), session(TODAY, 20),
    ], TODAY));
    expect(review).toMatchObject({
      heading: 'Esta semana hasta ahora',
      summary: '1 h más que la semana pasada hasta el miércoles',
    });
    expect(review.chart.days.map((d) => d.label)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    expect(review.stats[0]).toEqual({ value: '3 de 3', label: 'días de práctica' });
    expect(review.insights.map((i) => i.title)).toContain('El martes fue tu día más completo');
    expect(review.insights.map((i) => i.title)).toContain('3 de 3 sesiones empezaron por la mañana');
  });

  it('sums up a month and a year', () => {
    const sessions = [session('2026-11-02', 30), session('2026-12-01', 60), session('2026-12-02', 30)];
    expect(plain(getReview('month', sessions, TODAY))).toMatchObject({
      heading: 'Diciembre hasta ahora',
      summary: '1 h más que a estas alturas de noviembre',
      chart: { name: 'Diciembre', previousName: 'Noviembre' },
    });
    const year = plain(getReview('year', sessions, TODAY));
    expect(year.summary).toBe('Diciembre es tu mes más completo, 1 h 30 min');
    expect(year.chart.months.map((m) => m.label).join('')).toBe('EFMAMJJASOND');
    expect(year.insights.at(-1).detail).toBe('Martes, 1 dic.');
    expect(groupByMonth(sessions).map((g) => g.title)).toEqual(['Diciembre de 2026', 'Noviembre de 2026']);
  });

  it('describes the scores', () => {
    const sessions = [
      session('2026-11-02', 30, 7, { equanimity: 3 }), session('2026-11-03', 30, 7, { equanimity: 4 }),
      session('2026-12-01', 30, 7, { equanimity: 4 }),
    ];
    const { title, questions } = getMonthScores(sessions, TODAY);
    expect(title).toBe('Diciembre');
    expect(questions[0]).toMatchObject({ name: 'Ecuanimidad', average: '4,0', detail: '3,5 en nov' });
    expect(questions[1]).toMatchObject({ name: 'Consciencia', average: '–', detail: 'Sin puntuar aún' });
  });

  it('finds the same patterns as in English', () => {
    const sessions = Array.from({ length: 24 }, (_, i) => {
      const date = new Date(2026, 10, 28 + i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return i % 2
        ? session(iso, 30, 7, { equanimity: 5, awareness: 3 })
        : session(iso, 30, 20, { equanimity: 2, awareness: 3 });
    });
    const spanish = getPatterns(sessions, TODAY);
    useLanguageStore.setState({ language: 'en' });
    const english = getPatterns(sessions, TODAY);
    expect(spanish.clear.map((p) => p.icon)).toEqual(english.clear.map((p) => p.icon));
    expect(spanish.unclear).toHaveLength(english.unclear.length);
    expect(spanish.clear[0]).toEqual({
      name: 'Momento del día',
      icon: 'weather-sunny',
      title: 'Tienes más ecuanimidad por la mañana',
      detail: 'Ecuanimidad: 5,0 por la mañana y 2,0 al final del día.',
    });
  });
});

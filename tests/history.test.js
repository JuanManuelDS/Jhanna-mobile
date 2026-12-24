// Fault-injection tests for the meditation history: every save must survive
// crashes, failed reads and writes, and the loss or damage of either copy.

let disk; // survives a "restart"; { store: {key: text}, files: {uri: text} }
let faults; // { [operation]: true } → that operation rejects
let opsUntilCrash; // null = never; at 0 the app is dead and nothing else happens

const FILE = 'file:///doc/meditation-history/history.json';

let app = null; // loaded modules, reused by the next launch unless the app crashed

function startApp() {
  if (app) {
    app.setState({ sessions: [], streak: { current: 0, longest: 0 }, hydrated: false });
    return app;
  }
  jest.resetModules();
  const step = (name, effect, halfEffect) =>
    jest.fn(async (...args) => {
      if (opsUntilCrash === 0) return new Promise(() => {});
      if (opsUntilCrash != null) {
        opsUntilCrash--;
        if (opsUntilCrash === 0) {
          halfEffect?.(...args);
          return new Promise(() => {});
        }
      }
      if (faults[name]) throw new Error(`${name} failed`);
      return effect(...args);
    });

  jest.doMock('@react-native-async-storage/async-storage', () => ({
    getItem: step('storeRead', (k) => disk.store[k] ?? null),
    setItem: step('storeWrite', (k, v) => {
      disk.store[k] = v;
    }),
  }));
  jest.doMock('expo-file-system/legacy', () => ({
    documentDirectory: 'file:///doc/',
    getInfoAsync: step('fileRead', (uri) => ({ exists: uri in disk.files })),
    readAsStringAsync: step('fileRead', (uri) => disk.files[uri]),
    makeDirectoryAsync: step('fileWrite', () => {}),
    writeAsStringAsync: step(
      'fileWrite',
      (uri, text) => {
        disk.files[uri] = text;
      },
      (uri, text) => {
        disk.files[uri] = text.slice(0, text.length / 2);
      }
    ),
    moveAsync: step('fileMove', ({ from, to }) => {
      disk.files[to] = disk.files[from];
      delete disk.files[from];
    }),
  }));
  app = require('../src/store/useAppStore').default;
  return app;
}

// Runs `action` with the app dying at storage operation `n`. Returns whether it died.
async function crashAt(n, action) {
  opsUntilCrash = n;
  action();
  await new Promise((r) => setTimeout(r, 5));
  const crashed = opsUntilCrash === 0;
  opsUntilCrash = null;
  app = null;
  return crashed;
}

async function openApp() {
  const store = startApp();
  await store.getState().hydrate();
  return store;
}

const minutes = (store) => store.getState().sessions.map((s) => s.duration);
const storedIn = {
  store: () => JSON.parse(disk.store.sessions ?? '[]').map((s) => s.duration),
  file: () => (disk.files[FILE] ? JSON.parse(disk.files[FILE]).sessions.map((s) => s.duration) : []),
};

const OLD = [
  { date: '2026-05-01', duration: 11, timestamp: 1777600000000 },
  { date: '2026-05-02', duration: 12, timestamp: 1777700000000 },
  { date: '2026-05-03', duration: 13, timestamp: 1777800000000 },
];

function seedOldVersion() {
  // What an install from before the second copy existed looks like.
  disk.store.sessions = JSON.stringify(OLD);
  disk.store.streak = JSON.stringify({ current: 0, longest: 9 });
}

beforeEach(() => {
  app = null;
  disk = { store: {}, files: {} };
  faults = {};
  opsUntilCrash = null;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('updating from the previous version', () => {
  test('keeps every session and the longest streak, and creates the second copy', async () => {
    seedOldVersion();
    const store = await openApp();
    expect(store.getState().sessions).toEqual(OLD);
    expect(store.getState().streak.longest).toBe(9);
    expect(storedIn.file()).toEqual([11, 12, 13]);
    expect(JSON.parse(disk.store.sessions)).toEqual(OLD);
  });

  test('a new session is identical in memory and in both copies, so it never duplicates', async () => {
    seedOldVersion();
    const store = await openApp();
    const { saved } = await store.getState().commitCompletedSession({ durationMinutes: 20 });
    expect(saved).toBe(true);
    const inMemory = store.getState().sessions;
    expect(JSON.parse(disk.store.sessions)).toEqual(inMemory);
    expect(JSON.parse(disk.files[FILE]).sessions).toEqual(inMemory);
    for (let i = 0; i < 3; i++) expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
  });
});

describe('losing or damaging one copy', () => {
  beforeEach(async () => {
    seedOldVersion();
    await openApp();
  });

  test.each([
    ['AsyncStorage database is deleted', () => { disk.store = {}; }],
    ['AsyncStorage sessions are cut short', () => { disk.store.sessions = disk.store.sessions.slice(0, 40); }],
    ['AsyncStorage sessions are not a list', () => { disk.store.sessions = '{"a":1}'; }],
    ['AsyncStorage sessions are null', () => { disk.store.sessions = 'null'; }],
    ['streak is damaged', () => { disk.store.streak = '{'; }],
    ['settings are damaged', () => { disk.store.settings = '{'; }],
    ['file is deleted', () => { disk.files = {}; }],
    ['file is empty', () => { disk.files[FILE] = ''; }],
    ['file is cut short', () => { disk.files[FILE] = disk.files[FILE].slice(0, 40); }],
    ['one entry is garbage', () => { disk.store.sessions = JSON.stringify([null, ...OLD]); }],
  ])('%s: everything comes back and both copies are repaired', async (_name, damage) => {
    damage();
    const store = await openApp();
    expect(minutes(store)).toEqual([11, 12, 13]);
    expect(store.getState().streak.longest).toBe(9);
    await store.getState().commitCompletedSession({ durationMinutes: 20 });
    expect(storedIn.store()).toEqual([11, 12, 13, 20]);
    expect(storedIn.file()).toEqual([11, 12, 13, 20]);
  });

  test('damaged text is kept aside instead of being thrown away', async () => {
    const damaged = disk.store.sessions.slice(0, 90);
    disk.store.sessions = damaged;
    await openApp();
    expect(disk.store['sessions.damaged']).toBe(damaged);
  });
});

test('damaged sessions do not take the saved timers down with them', async () => {
  const timer = { id: 't1', name: 'Morning', prepSeconds: 60, meditationTime: 60, startBell: 'Grave', endBell: 'Grave' };
  disk.store = { sessions: '[{', savedTimers: JSON.stringify([timer]) };
  const store = await openApp();
  expect(store.getState().savedTimers).toEqual([timer]);
});

describe('failed reads and writes', () => {
  test('an unreadable AsyncStorage is never overwritten, even with no second copy yet', async () => {
    seedOldVersion();
    faults = { storeRead: true };
    const store = await openApp();
    const { saved } = await store.getState().commitCompletedSession({ durationMinutes: 20 });
    expect(saved).toBe(true);
    expect(JSON.parse(disk.store.sessions)).toEqual(OLD);
    faults = {};
    expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
  });

  test('an unreadable file is never overwritten', async () => {
    seedOldVersion();
    await openApp();
    disk.store = {};
    faults = { fileRead: true };
    const store = await openApp();
    await store.getState().commitCompletedSession({ durationMinutes: 20 });
    faults = {};
    expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
  });

  test.each([['storeWrite'], ['fileWrite'], ['fileMove']])('%s failing still saves the session', async (op) => {
    seedOldVersion();
    const store = await openApp();
    faults = { [op]: true };
    const { saved } = await store.getState().commitCompletedSession({ durationMinutes: 20 });
    expect(saved).toBe(true);
    faults = {};
    expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
    expect(storedIn.store()).toEqual([11, 12, 13, 20]);
    expect(storedIn.file()).toEqual([11, 12, 13, 20]);
  });

  test('when nothing can be written it says so, keeps the session, and retry saves it once', async () => {
    seedOldVersion();
    const store = await openApp();
    faults = { storeWrite: true, fileWrite: true };
    expect((await store.getState().commitCompletedSession({ durationMinutes: 20 })).saved).toBe(false);
    expect(minutes(store)).toEqual([11, 12, 13, 20]);
    expect((await store.getState().retrySaveSessions()).saved).toBe(false);
    faults = {};
    expect((await store.getState().retrySaveSessions()).saved).toBe(true);
    expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
  });

  test('an unsaved session is saved together with the next one', async () => {
    const store = await openApp();
    faults = { storeWrite: true, fileWrite: true };
    await store.getState().commitCompletedSession({ durationMinutes: 20 });
    faults = {};
    await store.getState().commitCompletedSession({ durationMinutes: 21 });
    expect(minutes(await openApp())).toEqual([20, 21]);
  });
});

test('simultaneous saves do not overwrite each other', async () => {
  let now = 1800000000000;
  jest.spyOn(Date, 'now').mockImplementation(() => now++);
  const store = await openApp();
  await Promise.all(
    [1, 2, 3, 4, 5].map((n) => store.getState().commitCompletedSession({ durationMinutes: n }))
  );
  expect(minutes(store)).toEqual([1, 2, 3, 4, 5]);
  expect(minutes(await openApp())).toEqual([1, 2, 3, 4, 5]);
});

test('two overlapping saves that do not know about each other both survive', async () => {
  await openApp();
  const { saveSessions } = require('../src/utils/session');
  await Promise.all([saveSessions([OLD[0]]), saveSessions([OLD[1]])]);
  expect(storedIn.store()).toEqual([11, 12]);
  expect(storedIn.file()).toEqual([11, 12]);
});

describe('the app dying at any moment', () => {
  test('during the first launch after updating, no session is lost', async () => {
    let n = 0;
    let crashed;
    do {
      n++;
      disk = { store: {}, files: {} };
      seedOldVersion();
      crashed = await crashAt(n, () => startApp().getState().hydrate());
      expect(minutes(await openApp())).toEqual([11, 12, 13]);
    } while (crashed);
    expect(n).toBeGreaterThan(8);
  }, 20000);

  test('while saving, older sessions are safe and the new one is whole or absent', async () => {
    let n = 0;
    let crashed;
    do {
      n++;
      disk = { store: {}, files: {} };
      seedOldVersion();
      const store = await openApp();
      let saved = false;
      crashed = await crashAt(n, () =>
        store.getState().commitCompletedSession({ durationMinutes: 20 }).then((r) => {
          saved = r.saved;
        })
      );
      const after = minutes(await openApp());
      expect(after.slice(0, 3)).toEqual([11, 12, 13]);
      expect(after.slice(3)).toEqual(saved || after.length === 4 ? [20] : []);
    } while (crashed);
    expect(n).toBeGreaterThan(8);
  }, 20000);
});

test('years of random failures never lose a session reported as saved', async () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let now = 1800000000000;
  jest.spyOn(Date, 'now').mockImplementation(() => now++);

  const expected = [];
  let failures = 0;
  for (let day = 1; day <= 400; day++) {
    // A healthy launch syncs both copies, then one of them may be destroyed.
    faults = {};
    await openApp();
    const r = random();
    if (r < 0.1) disk.store = {};
    else if (r < 0.2) disk.files = {};
    else if (r < 0.25) disk.store.sessions = '[{"date":"20';

    // The damage heals on the next healthy launch; then storage misbehaves.
    await openApp();
    for (const op of ['storeRead', 'storeWrite', 'fileRead', 'fileWrite', 'fileMove']) {
      faults[op] = random() < 0.3;
    }
    const store = await openApp();
    const { saved } = await store.getState().commitCompletedSession({ durationMinutes: day });
    if (saved) expected.push(day);
    else failures++;
  }
  faults = {};
  expect(failures).toBeGreaterThan(20);
  expect(minutes(await openApp())).toEqual(expected);
});

test('ten years of daily sessions stay complete and tiny next to the 25 MB backup limit', async () => {
  const many = Array.from({ length: 3650 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    duration: 60,
    timestamp: 1767225600000 + i * 86400000,
    ratings: { focus: 10, body: 10, metta: 10, outOf: 10 },
    ratedAt: 1767225660000 + i * 86400000,
  }));
  disk.store.sessions = JSON.stringify(many);
  const store = await openApp();
  expect(store.getState().sessions).toHaveLength(3650);
  const bytes = disk.store.sessions.length + disk.files[FILE].length;
  expect(bytes).toBeLessThan(1024 * 1024);
});

describe('ratings', () => {
  const ratingsOf = (store) => store.getState().sessions.map((s) => s.ratings);
  const RATED = { focus: 8, body: 6, metta: 10, outOf: 10 };
  const LAST = OLD[2].timestamp;

  beforeEach(seedOldVersion);

  test('are saved on their session only, in both copies, without adding a session', async () => {
    const store = await openApp();
    const { timestamp } = await store.getState().commitCompletedSession({ durationMinutes: 20 });
    expect((await store.getState().rateSession(timestamp, RATED)).saved).toBe(true);
    const inMemory = store.getState().sessions;
    expect(ratingsOf(store)).toEqual([undefined, undefined, undefined, RATED]);
    expect(JSON.parse(disk.store.sessions)).toEqual(inMemory);
    expect(JSON.parse(disk.files[FILE]).sessions).toEqual(inMemory);
    expect(inMemory.slice(0, 3)).toEqual(OLD);
    for (let i = 0; i < 3; i++) expect((await openApp()).getState().sessions).toEqual(inMemory);
  });

  test('from the 1 to 5 version are never rewritten, and rating again replaces them whole', async () => {
    const old = [...OLD.slice(0, 1), ...OLD.slice(1).map((s) => ({ ...s, ratings: { focus: 4, body: 2 }, ratedAt: 1 }))];
    disk.store.sessions = JSON.stringify(old);
    let store = await openApp();
    await store.getState().commitCompletedSession({ durationMinutes: 20 });
    store = await openApp();
    expect(store.getState().sessions.slice(0, 3)).toEqual(old);
    await store.getState().rateSession(LAST, { focus: 7 });
    store = await openApp();
    expect(minutes(store)).toEqual([11, 12, 13, 20]);
    expect(ratingsOf(store).slice(0, 3)).toEqual([undefined, { focus: 4, body: 2 }, { focus: 7, outOf: 10 }]);
    expect(JSON.parse(disk.store.sessions)).toEqual(JSON.parse(disk.files[FILE]).sessions);
  });

  test('tapped quickly one after another are all kept', async () => {
    const store = await openApp();
    const { rateSession } = store.getState();
    const saves = [rateSession(LAST, { focus: 4 })];
    saves.push(rateSession(LAST, { focus: 4, body: 3 }), rateSession(LAST, RATED));
    await saves[0];
    expect(ratingsOf(store)[2]).toEqual(RATED);
    await Promise.all(saves);
    expect(ratingsOf(store)[2]).toEqual(RATED);
    expect(ratingsOf(await openApp())[2]).toEqual(RATED);
  });

  test.each([['storeWrite'], ['fileWrite'], ['fileMove']])(
    'a change or a cleared answer survives %s failing',
    async (op) => {
      const store = await openApp();
      await store.getState().rateSession(LAST, RATED);
      faults = { [op]: true };
      expect((await store.getState().rateSession(LAST, { focus: 1 })).saved).toBe(true);
      faults = {};
      const reopened = await openApp();
      expect(minutes(reopened)).toEqual([11, 12, 13]);
      expect(ratingsOf(reopened)[2]).toEqual({ focus: 1, outOf: 10 });
      expect(JSON.parse(disk.store.sessions)).toEqual(JSON.parse(disk.files[FILE]).sessions);
    }
  );

  test.each([
    ['AsyncStorage', () => { disk.store = {}; }],
    ['the file', () => { disk.files = {}; }],
  ])('come back when %s is lost', async (_name, lose) => {
    const store = await openApp();
    await store.getState().rateSession(LAST, RATED);
    lose();
    expect(ratingsOf(await openApp())[2]).toEqual(RATED);
  });

  test('the latest answer wins even if the phone clock was set back', async () => {
    const store = await openApp();
    await store.getState().rateSession(LAST, { focus: 1 });
    jest.spyOn(Date, 'now').mockReturnValue(1000);
    await store.getState().rateSession(LAST, RATED);
    expect(ratingsOf(await openApp())[2]).toEqual(RATED);
  });

  test('the app dying while rating never harms a session', async () => {
    let n = 0;
    let crashed;
    do {
      n++;
      disk = { store: {}, files: {} };
      seedOldVersion();
      const store = await openApp();
      crashed = await crashAt(n, () => store.getState().rateSession(LAST, RATED));
      const reopened = await openApp();
      expect(minutes(reopened)).toEqual([11, 12, 13]);
      expect([undefined, RATED]).toContainEqual(ratingsOf(reopened)[2]);
    } while (crashed);
    expect(n).toBeGreaterThan(8);
  }, 20000);
});

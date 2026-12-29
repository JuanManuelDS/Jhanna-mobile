// Fault-injection tests for the meditation history: every save must survive
// crashes, failed reads and writes, and the loss or damage of either copy.

let disk; // survives a "restart"; { store: {key: text}, files: {uri: text} }
let faults; // { [operation]: true } → that operation rejects
let opsUntilCrash; // null = never; at 0 the app is dead and nothing else happens

const FILE = 'file:///doc/meditation-history/history.json';
const CHECK_INS = 'file:///doc/meditation-history/check-ins.json';

let platform; // 'android' or 'ios'; they write the file differently
let app = null; // loaded modules, reused by the next launch unless the app crashed

function startApp() {
  if (app) {
    const { DEFAULT_PLAN } = require('../src/utils/checkIns');
    app.setState({
      sessions: [],
      streak: { current: 0, longest: 0 },
      plan: DEFAULT_PLAN,
      checkIns: [],
      hydrated: false,
    });
    return app;
  }
  jest.resetModules();
  require('react-native').Platform.OS = platform;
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
        // iOS replaces the whole file or nothing (`atomically: true`).
        if (platform === 'android') disk.files[uri] = text.slice(0, text.length / 2);
      }
    ),
    moveAsync: step(
      'fileMove',
      ({ from, to }) => {
        disk.files[to] = disk.files[from];
        delete disk.files[from];
      },
      ({ to }) => {
        // iOS deletes the old file before it moves the new one.
        if (platform === 'ios') delete disk.files[to];
      }
    ),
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

describe.each(['android', 'ios'])('on %s', (os) => {
  beforeEach(() => {
    platform = os;
  });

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
        // The file alone must still hold them, in case AsyncStorage is lost too.
        expect(storedIn.file().slice(0, 3)).toEqual([11, 12, 13]);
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
      ratings: { focus: 4, body: 3, metta: 5 },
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
    const RATED = { focus: 4, body: 3, metta: 5 };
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

    test('from the 1 to 10 version are never rewritten by loading or saving', async () => {
      const old = [...OLD.slice(0, 2), { ...OLD[2], ratings: { focus: 7, outOf: 10 }, ratedAt: 1 }];
      disk.store.sessions = JSON.stringify(old);
      await (await openApp()).getState().commitCompletedSession({ durationMinutes: 20 });
      const store = await openApp();
      expect(minutes(store)).toEqual([11, 12, 13, 20]);
      expect(store.getState().sessions.slice(0, 3)).toEqual(old);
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
        expect(ratingsOf(reopened)[2]).toEqual({ focus: 1 });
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
      // iOS saves in one step fewer: it doesn't rename a temp file.
      expect(n).toBe(platform === 'ios' ? 8 : 9);
    }, 20000);
  });

  describe('logs', () => {
    const LAST = OLD[2].timestamp;
    const RATED = { equanimity: 4, awareness: 3 };
    const LOG = {
      before: ['agitated', 'sleepy'],
      difficulties: [{ id: 'restlessness', did: 'anapana' }, { id: 'pain' }],
      after: ['calm'],
      context: ['workedALot'],
      note: 'Heat in the "left" knee\n¿y después?',
    };
    const lastOf = (store) => store.getState().sessions[2];
    const inBoth = () => {
      const store = JSON.parse(disk.store.sessions);
      expect(JSON.parse(disk.files[FILE]).sessions).toEqual(store);
      return store;
    };

    beforeEach(seedOldVersion);

    test('are saved on their session only, in both copies, beside its ratings', async () => {
      const store = await openApp();
      await store.getState().logSession(LAST, LOG);
      await store.getState().rateSession(LAST, RATED);
      for (const s of [store, await openApp(), await openApp()]) {
        expect(lastOf(s)).toMatchObject({ ...OLD[2], log: LOG, ratings: RATED });
        expect(s.getState().sessions.slice(0, 2)).toEqual(OLD.slice(0, 2));
      }
      expect(inBoth()).toEqual(store.getState().sessions);
    });

    test('keep every part when they are tapped quickly one after another', async () => {
      const store = await openApp();
      const { logSession, rateSession } = store.getState();
      await Promise.all([
        ...Object.keys(LOG).map((part) => logSession(LAST, { [part]: LOG[part] })),
        rateSession(LAST, RATED),
      ]);
      expect(lastOf(await openApp())).toMatchObject({ log: LOG, ratings: RATED });
    });

    test('do not keep the parts that were cleared', async () => {
      const store = await openApp();
      await store.getState().logSession(LAST, LOG);
      await store.getState().logSession(LAST, { note: '', difficulties: [] });
      const { note, difficulties, ...rest } = LOG;
      expect(lastOf(await openApp()).log).toEqual(rest);
    });

    test.each([['storeWrite'], ['fileWrite'], ['fileMove']])(
      'a change survives %s failing, and the older copy never wins',
      async (op) => {
        const store = await openApp();
        await store.getState().logSession(LAST, LOG);
        await store.getState().rateSession(LAST, RATED);
        faults = { [op]: true };
        expect((await store.getState().logSession(LAST, { note: 'new' })).saved).toBe(true);
        faults = {};
        expect(lastOf(await openApp())).toMatchObject({ log: { ...LOG, note: 'new' }, ratings: RATED });
        inBoth();
      }
    );

    test('when nothing can be written it says so, and the next change saves both', async () => {
      const store = await openApp();
      faults = { storeWrite: true, fileWrite: true };
      expect((await store.getState().logSession(LAST, { note: 'first' })).saved).toBe(false);
      faults = {};
      expect((await store.getState().logSession(LAST, { before: ['calm'] })).saved).toBe(true);
      expect(lastOf(await openApp()).log).toEqual({ note: 'first', before: ['calm'] });
    });

    test('a rating in one copy and a log in the other both come back', async () => {
      disk.store.sessions = JSON.stringify([...OLD.slice(0, 2), { ...OLD[2], ratings: RATED, ratedAt: 5 }]);
      disk.files[FILE] = JSON.stringify({
        sessions: [...OLD.slice(0, 2), { ...OLD[2], log: LOG, loggedAt: 4 }],
        longest: 9,
      });
      expect(lastOf(await openApp())).toMatchObject({ ratings: RATED, log: LOG });
      inBoth();
    });

    test('the app dying while logging never harms a session', async () => {
      let n = 0;
      let crashed;
      do {
        n++;
        disk = { store: {}, files: {} };
        seedOldVersion();
        const store = await openApp();
        await store.getState().rateSession(LAST, RATED);
        crashed = await crashAt(n, () => store.getState().logSession(LAST, LOG));
        const reopened = await openApp();
        expect(minutes(reopened)).toEqual([11, 12, 13]);
        expect([undefined, LOG]).toContainEqual(lastOf(reopened).log);
        expect(lastOf(reopened).ratings).toEqual(RATED);
      } while (crashed);
      expect(n).toBeGreaterThan(6); // fewer steps on iOS, which has no temp file
    }, 20000);

    test('move with a group sitting when its time or its mark changes', async () => {
      const store = await openApp();
      const values = { date: '2026-05-04', startMinutes: 1170, duration: 60 };
      const { timestamp } = await store.getState().addSession(values);
      await store.getState().logSession(timestamp, LOG);
      const marked = await store.getState().editSession(timestamp, { ...values, group: true });
      const moved = await store.getState().editSession(marked.timestamp, { ...values, group: true, duration: 45 });
      expect(new Set([timestamp, marked.timestamp, moved.timestamp]).size).toBe(3);
      const reopened = await openApp();
      expect(minutes(reopened)).toEqual([11, 12, 13, 45]);
      expect(reopened.getState().sessions[3]).toMatchObject({ group: true, log: LOG, timestamp: moved.timestamp });
      inBoth();
    });

    test('years of full logs stay far below the backup limit and what AsyncStorage can read', async () => {
      const three = Array.from({ length: 3 * 730 }, (_, i) => ({
        ...OLD[0],
        timestamp: 1767225600000 + i * 43200000,
        ratings: RATED,
        ratedAt: 1767225660000 + i * 43200000,
        log: { ...LOG, note: 'x'.repeat(200) },
        loggedAt: 1767225660000 + i * 43200000,
      }));
      expect(JSON.stringify(three).length).toBeLessThan(1.5 * 1024 * 1024);
    });
  });

  describe('check-ins and the sitting plan', () => {
    const REFLECTION = { balance: 'Faster at work', sila: 'Good' };
    const dataOf = (store) => {
      const { plan, checkIns } = store.getState();
      return { plan, checkIns };
    };
    const inBoth = () => {
      const store = JSON.parse(disk.store.checkIns);
      expect(JSON.parse(disk.files[CHECK_INS])).toEqual(store);
      return store;
    };
    const PLAN = { morning: 60, evening: 17, group: 1 };

    async function openWithCheckIn() {
      const store = await openApp();
      await store.getState().updateCheckIn({ reflection: REFLECTION, copiedAt: 5, plan: PLAN });
      return store;
    }

    beforeEach(seedOldVersion);

    test('write nothing until there is something to keep', async () => {
      const store = await openApp();
      expect(dataOf(store)).toEqual({ plan: PLAN, checkIns: [] });
      expect(disk.store.checkIns).toBeUndefined();
      expect(disk.files[CHECK_INS]).toBeUndefined();
    });

    test('closing one moves the evening sit, in both copies, and never touches the sessions', async () => {
      const store = await openWithCheckIn();
      const before = disk.store.sessions;
      expect((await store.getState().finishCheckIn('add')).saved).toBe(true);
      await store.getState().finishCheckIn('add'); // nothing is open any more
      for (const s of [store, await openApp()]) {
        expect(dataOf(s).plan).toMatchObject({ morning: 60, evening: 18, group: 1 });
        expect(dataOf(s).checkIns).toHaveLength(1);
        expect(dataOf(s).checkIns[0]).toMatchObject({ reflection: REFLECTION, plan: PLAN, step: 'add' });
      }
      inBoth();
      expect(disk.store.sessions).toBe(before);
      expect(minutes(store)).toEqual([11, 12, 13]);
    });

    test('the next one is a new one', async () => {
      const store = await openWithCheckIn();
      await store.getState().finishCheckIn('stay');
      await store.getState().updateCheckIn({ reflection: { sila: 'Second' } });
      expect((await openApp()).getState().checkIns.map((c) => c.reflection.sila)).toEqual(['Good', 'Second']);
    });

    test.each([
      ['AsyncStorage is lost', () => { disk.store = {}; }],
      ['AsyncStorage is damaged', () => { disk.store.checkIns = '{"plan'; }],
      ['the file is lost', () => { disk.files = {}; }],
      ['the file is damaged', () => { disk.files[CHECK_INS] = 'null'; }],
    ])('come back when %s', async (_name, damage) => {
      const store = await openWithCheckIn();
      await store.getState().updatePlan({ evening: 20 });
      const before = dataOf(store);
      damage();
      expect(dataOf(await openApp())).toEqual(before);
      expect(inBoth()).toEqual(before);
    });

    test.each([['storeWrite'], ['fileWrite'], ['fileMove']])('the latest change survives %s failing', async (op) => {
      const store = await openWithCheckIn();
      faults = { [op]: true };
      expect((await store.getState().updateCheckIn({ reflection: { sila: 'new' } })).saved).toBe(true);
      await store.getState().updatePlan({ evening: 19 });
      faults = {};
      const reopened = await openApp();
      expect(reopened.getState().checkIns[0]).toMatchObject({ reflection: { sila: 'new' }, copiedAt: 5 });
      expect(reopened.getState().plan.evening).toBe(19);
      inBoth();
    });

    test('a copy that can’t be read is never overwritten', async () => {
      await openWithCheckIn();
      const before = disk.store.checkIns;
      faults = { storeRead: true };
      const store = await openApp();
      await store.getState().updatePlan({ evening: 25 });
      expect(disk.store.checkIns).toBe(before);
      faults = {};
      expect((await openApp()).getState()).toMatchObject({
        plan: { evening: 25 },
        checkIns: [{ reflection: REFLECTION }],
      });
    });

    test('damaged ones never take the sessions down with them', async () => {
      disk.store.checkIns = '[{';
      disk.files[CHECK_INS] = '{"plan":{"evening":"x"},"checkIns":[null,{"a":1}]}';
      const store = await openApp();
      expect(minutes(store)).toEqual([11, 12, 13]);
      expect(dataOf(store)).toEqual({ plan: PLAN, checkIns: [] });
      expect(disk.store['checkIns.damaged']).toBe('[{');
    });

    test('the app dying while closing one keeps it whole', async () => {
      let n = 0;
      let crashed;
      do {
        n++;
        disk = { store: {}, files: {} };
        seedOldVersion();
        const store = await openWithCheckIn();
        crashed = await crashAt(n, () => store.getState().finishCheckIn('add'));
        const { plan, checkIns } = dataOf(await openApp());
        expect(checkIns).toHaveLength(1);
        expect(checkIns[0].reflection).toEqual(REFLECTION);
        expect(plan.evening).toBe(checkIns[0].closedAt ? 18 : 17); // never one without the other
      } while (crashed);
      expect(n).toBeGreaterThan(5);
    }, 20000);
  });

  describe('sessions added by hand', () => {
    const GROUP = { date: '2026-05-04', startMinutes: 19 * 60 + 30, duration: 45 };
    const LONGER = { ...GROUP, duration: 60 };
    const RATED = { focus: 4, body: 3, metta: 5 };
    const inBoth = () => {
      const store = JSON.parse(disk.store.sessions);
      expect(JSON.parse(disk.files[FILE]).sessions).toEqual(store);
      return store;
    };
    const added = (store) => store.getState().sessions.find((s) => s.manual);

    async function openWithGroup() {
      const store = await openApp();
      await store.getState().addSession(GROUP);
      return store;
    }

    beforeEach(() => {
      seedOldVersion();
      jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 4, 5, 9).getTime());
      jest.useFakeTimers({ now: new Date(2026, 4, 5, 9), doNotFake: ['setTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'] });
    });
    afterEach(() => jest.useRealTimers());

    test('are saved in both copies on the chosen day, and join the streak', async () => {
      const store = await openApp();
      expect(store.getState().streak.current).toBe(0);
      const { saved, streak, timestamp } = await store.getState().addSession(GROUP);
      expect(saved).toBe(true);
      expect(streak.current).toBe(4);
      const addedAt = Date.now();
      expect(added(store)).toEqual({ date: '2026-05-04', duration: 45, timestamp, manual: true, addedAt });
      expect(new Date(timestamp)).toEqual(new Date(2026, 4, 4, 20, 15));
      expect(inBoth()).toEqual(store.getState().sessions);
      for (let i = 0; i < 3; i++) expect(minutes(await openApp())).toEqual([11, 12, 13, 45]);
    });

    test('can be rated, and the form remembers the last time and length', async () => {
      const store = await openWithGroup();
      await store.getState().rateSession(added(store).timestamp, RATED);
      const reopened = await openApp();
      expect(added(reopened).ratings).toEqual(RATED);
      expect(reopened.getState().sessionDefaults.lastAdded).toEqual({ startMinutes: 1170, duration: 45 });
    });

    test('a changed one replaces the old one and keeps its ratings', async () => {
      const store = await openWithGroup();
      await store.getState().rateSession(added(store).timestamp, RATED);
      expect((await store.getState().editSession(added(store).timestamp, LONGER)).saved).toBe(true);
      for (const s of [store, await openApp(), await openApp()]) {
        expect(minutes(s)).toEqual([11, 12, 13, 60]);
        expect(added(s)).toMatchObject({ date: GROUP.date, ratings: RATED, manual: true });
      }
      inBoth();
    });

    test('keep when they were added, through a change and the loss of either copy', async () => {
      const addedAt = Date.now();
      const store = await openWithGroup();
      jest.setSystemTime(addedAt + 60000);
      await store.getState().editSession(added(store).timestamp, LONGER);
      expect(added(store).addedAt).toBe(addedAt);
      inBoth();
      delete disk.store.sessions;
      expect(added(await openApp()).addedAt).toBe(addedAt);
      delete disk.files[FILE];
      expect(added(await openApp()).addedAt).toBe(addedAt);
    });

    test('added before an update, and then changed, are not taken as newly added', async () => {
      const store = await openWithGroup();
      const { addedAt, ...old } = added(store);
      store.setState({ sessions: [old] });
      disk = { store: {}, files: {} };
      await store.getState().editSession(old.timestamp, LONGER);
      expect(added(store)).not.toHaveProperty('addedAt');
    });

    test('changing one there and back again keeps it', async () => {
      const store = await openWithGroup();
      await store.getState().editSession(added(store).timestamp, LONGER);
      await store.getState().editSession(added(store).timestamp, GROUP);
      expect(minutes(store)).toEqual([11, 12, 13, 45]);
      expect(minutes(await openApp())).toEqual([11, 12, 13, 45]);
    });

    test('a deleted one leaves the history and the streak, and stays away', async () => {
      const store = await openWithGroup();
      const { saved, streak } = await store.getState().deleteSession(added(store).timestamp);
      expect(saved).toBe(true);
      expect(streak.current).toBe(0);
      expect(store.getState().sessions).toEqual(OLD);
      await store.getState().commitCompletedSession({ durationMinutes: 20 });
      for (let i = 0; i < 3; i++) expect(minutes(await openApp())).toEqual([11, 12, 13, 20]);
    });

    test('the same one can be added again after deleting it', async () => {
      const store = await openWithGroup();
      await store.getState().deleteSession(added(store).timestamp);
      await store.getState().addSession(GROUP);
      expect(minutes(await openApp())).toEqual([11, 12, 13, 45]);
    });

    test('sessions from the timer can never be changed or deleted', async () => {
      const store = await openApp();
      await store.getState().deleteSession(OLD[0].timestamp);
      await store.getState().editSession(OLD[1].timestamp, GROUP);
      expect(store.getState().sessions).toEqual(OLD);
      // Not even by a stray mark in one of the copies.
      disk.store.sessions = JSON.stringify(OLD.map((s) => ({ ...s, deletedAt: 1 })));
      expect(minutes(await openApp())).toEqual([11, 12, 13]);
    });

    test.each([['storeWrite'], ['fileWrite'], ['fileMove']])(
      '%s failing never brings a deleted one back, or loses a changed one',
      async (op) => {
        const store = await openWithGroup();
        faults = { [op]: true };
        expect((await store.getState().editSession(added(store).timestamp, LONGER)).saved).toBe(true);
        faults = {};
        const reopened = await openApp();
        expect(minutes(reopened)).toEqual([11, 12, 13, 60]);
        faults = { [op]: true };
        expect((await reopened.getState().deleteSession(added(reopened).timestamp)).saved).toBe(true);
        faults = {};
        expect(minutes(await openApp())).toEqual([11, 12, 13]);
        inBoth();
      }
    );

    test('a deletion that could not be saved is saved by the next try', async () => {
      const store = await openWithGroup();
      faults = { storeWrite: true, fileWrite: true };
      expect((await store.getState().deleteSession(added(store).timestamp)).saved).toBe(false);
      expect(minutes(store)).toEqual([11, 12, 13]);
      faults = {};
      expect((await store.getState().retrySaveSessions()).saved).toBe(true);
      expect(minutes(await openApp())).toEqual([11, 12, 13]);
    });

    test('a session finished or rated while another is deleted is kept', async () => {
      const store = await openWithGroup();
      const { deleteSession, rateSession, commitCompletedSession } = store.getState();
      await Promise.all([
        deleteSession(added(store).timestamp),
        rateSession(OLD[2].timestamp, RATED),
        commitCompletedSession({ durationMinutes: 20 }),
      ]);
      for (const s of [store, await openApp()]) {
        expect(minutes(s)).toEqual([11, 12, 13, 20]);
        expect(s.getState().sessions[2].ratings).toEqual(RATED);
      }
    });

    test.each([
      ['adding', (s) => s.addSession(GROUP), false, [[11, 12, 13], [11, 12, 13, 45]]],
      ['changing', (s, at) => s.editSession(at, LONGER), true, [[11, 12, 13, 45], [11, 12, 13, 60]]],
      ['deleting', (s, at) => s.deleteSession(at), true, [[11, 12, 13, 45], [11, 12, 13]]],
    ])('the app dying while %s leaves it before or after, never in between', async (_name, act, exists, outcomes) => {
      let n = 0;
      let crashed;
      do {
        n++;
        disk = { store: {}, files: {} };
        seedOldVersion();
        const store = exists ? await openWithGroup() : await openApp();
        const at = added(store)?.timestamp;
        crashed = await crashAt(n, () => act(store.getState(), at));
        expect(outcomes).toContainEqual(minutes(await openApp()));
      } while (crashed);
      expect(n).toBeGreaterThan(8);
    }, 30000);
  });

  test('random adding, changing and deleting with random failures ends as last reported', async () => {
    let seed = 11;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const timers = []; // durations over 100 come from the timer
    const manual = new Map(); // date → duration
    const sorted = (list) => [...list].sort((a, b) => a - b);
    for (let i = 0; i < 250; i++) {
      faults = {};
      await openApp();
      if (random() < 0.1) disk.store = {};
      else if (random() < 0.1) disk.files = {};
      const store = await openApp();
      // One copy at a time misbehaves; with both, a save is reported as failed.
      faults = [{}, { storeWrite: true }, { fileWrite: true }, { fileMove: true }][Math.floor(random() * 4)];
      const { addSession, editSession, deleteSession, commitCompletedSession, sessions } = store.getState();
      const duration = 1 + Math.floor(random() * 90);
      const target = sessions.filter((s) => s.manual)[Math.floor(random() * manual.size)];
      const action = random();
      let result;
      if (action < 0.2) {
        result = await commitCompletedSession({ durationMinutes: 101 + i });
        timers.push(101 + i);
      } else if (action < 0.6 || !target) {
        const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
        result = await addSession({ date, startMinutes: 600, duration });
        manual.set(date, duration);
      } else if (action < 0.8) {
        result = await editSession(target.timestamp, { date: target.date, startMinutes: 660, duration });
        manual.set(target.date, duration);
      } else {
        result = await deleteSession(target.timestamp);
        manual.delete(target.date);
      }
      expect(result.saved).toBe(true);
    }
    faults = {};
    expect(sorted(minutes(await openApp()))).toEqual(sorted([...timers, ...manual.values()]));
  }, 20000);
});

import {
  createManualSession,
  endsInFuture,
  findOverlap,
  stepStart,
  suggestValues,
  valuesOf,
} from '../src/utils/manualSession';
import { sessionStart } from '../src/utils/insights';

const GROUP = { startMinutes: 19 * 60 + 30, duration: 45 };
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('suggestValues', () => {
  it('starts with a meditation that ended just now', () => {
    const now = at(24, 18, 12);
    const values = suggestValues(null, now);
    expect(values).toEqual({ date: '2026-12-24', startMinutes: 17 * 60 + 40, duration: 30 });
    expect(endsInFuture(values, now.getTime())).toBe(false);
  });

  it('goes back to the day before just after midnight', () => {
    expect(suggestValues(null, at(24, 0, 10))).toEqual({
      date: '2026-12-23',
      startMinutes: 23 * 60 + 40,
      duration: 30,
    });
  });

  it('repeats the last time and length, on the latest day when it had ended', () => {
    expect(suggestValues(GROUP, at(24, 20, 14))).toEqual({ date: '2026-12-23', ...GROUP });
    expect(suggestValues(GROUP, at(24, 20, 15))).toEqual({ date: '2026-12-24', ...GROUP });
  });
});

it('steps to the next and previous quarter of an hour, within the day', () => {
  expect([stepStart(460, 1), stepStart(460, -1), stepStart(450, 1), stepStart(450, -1)]).toEqual([
    465, 450, 465, 435,
  ]);
  expect([stepStart(0, -1), stepStart(23 * 60 + 45, 1)]).toEqual([0, 23 * 60 + 45]);
});

describe('findOverlap', () => {
  const session = { date: '2026-12-23', duration: 30, timestamp: at(23, 7, 30).getTime() };
  const overlaps = (startMinutes, duration) =>
    findOverlap({ date: '2026-12-23', startMinutes, duration }, [session]) === session;

  it.each([
    ['the same time', 420, 30, true],
    ['inside it', 425, 5, true],
    ['around it', 400, 90, true],
    ['its last minutes', 445, 30, true],
    ['right before it', 390, 30, false],
    ['right after it', 450, 30, false],
  ])('%s', (_name, start, duration, expected) => expect(overlaps(start, duration)).toBe(expected));

  it('ignores less than a minute in common', () => {
    session.timestamp += 40000;
    expect(overlaps(450, 30)).toBe(false);
  });
});

describe('createManualSession', () => {
  const values = { date: '2026-12-23', ...GROUP };

  it('stores the end time, like the timer does, and can be read back', () => {
    const session = createManualSession(values, []);
    expect(session).toEqual({
      date: '2026-12-23',
      duration: 45,
      timestamp: at(23, 20, 15).getTime(),
      manual: true,
    });
    expect(sessionStart(session)).toEqual(at(23, 19, 30));
    expect(valuesOf(session)).toEqual({ ...values, group: false });
  });

  it('marks a group sitting', () => {
    const session = createManualSession({ ...values, group: true }, []);
    expect(session.group).toBe(true);
    expect(valuesOf(session)).toEqual({ ...values, group: true });
    expect(createManualSession({ ...values, group: false }, [])).not.toHaveProperty('group');
  });

  it('counts on the chosen day even if it ended after midnight', () => {
    const late = { date: '2026-12-23', startMinutes: 23 * 60 + 50, duration: 45 };
    const session = createManualSession(late, []);
    expect(session.date).toBe('2026-12-23');
    expect(valuesOf(session)).toMatchObject(late);
  });

  it('never repeats a timestamp', () => {
    const first = createManualSession(values, []);
    const second = createManualSession(values, [first]);
    const third = createManualSession(values, [first, second]);
    expect(new Set([first, second, third].map((s) => s.timestamp)).size).toBe(3);
    expect(valuesOf(third)).toMatchObject(values);
  });
});

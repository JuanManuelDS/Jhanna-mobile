import es from '../src/i18n/es';
import { useLanguageStore } from '../src/i18n';
import {
  countDifficulties,
  countPeriod,
  coveredBy,
  getCheckIn,
  normalizePlan,
  planAfter,
} from '../src/utils/checkIns';
import { checkInText } from '../src/utils/checkInText';
import { isLogged } from '../src/utils/sitLog';

const PLAN = { morning: 60, evening: 17, group: 1 };
const at = (month, day, hour = 0, minute = 0) => new Date(2026, month - 1, day, hour, minute).getTime();

// A sit that started at that time. Months from 12 on count from December 2026.
function sit(month, day, hour, duration, extra = {}) {
  const timestamp = at(month, day, hour) + duration * 60000;
  return { date: 'unused', duration, timestamp, ...extra };
}
const log = (parts, ratings) => ({ log: parts, loggedAt: 1, ...(ratings && { ratings, ratedAt: 1 }) });
const CALM = log({ before: ['calm'] });

beforeEach(() => useLanguageStore.setState({ language: 'en' }));

it('a word or a new score make a sit logged, but the old scores don’t', () => {
  expect(isLogged(sit(12, 1, 7, 60))).toBe(false);
  expect(isLogged({ log: {}, ratings: { focus: 4 } })).toBe(false);
  expect(isLogged({ ratings: { equanimity: 4 } })).toBe(true);
  expect(isLogged({ log: { note: 'x' } })).toBe(true);
});

describe('the plan', () => {
  it('moves the evening sit by a minute and never below one', () => {
    expect(planAfter(PLAN, 'add').evening).toBe(18);
    expect(planAfter(PLAN, 'stay').evening).toBe(17);
    expect(planAfter(PLAN, 'back').evening).toBe(16);
    expect(planAfter({ ...PLAN, evening: 1 }, 'back').evening).toBe(1);
    expect(planAfter({ ...PLAN, evening: 0 }, 'add').evening).toBe(0);
  });

  it('is repaired when what is stored makes no sense', () => {
    expect(normalizePlan(null)).toEqual(PLAN);
    expect(normalizePlan({ morning: -5, evening: '20', group: 99 })).toEqual({ morning: 0, evening: 17, group: 14 });
  });
});

describe('getCheckIn', () => {
  const OLD = sit(12, 20, 7, 60);
  const FIRST = sit(12, 28, 20, 17, CALM);

  it('waits for a first logged sit, and starts there', () => {
    expect(getCheckIn([], [OLD], '2026-12-28')).toBeNull();
    const later = sit(12, 29, 7, 60);
    expect(getCheckIn([], [later, OLD, FIRST], '2027-01-10')).toEqual({
      from: '2026-12-28',
      dueOn: '2027-01-11',
      due: false,
      sessions: [FIRST, later],
      late: [],
    });
    expect(getCheckIn([], [FIRST], '2027-01-11').due).toBe(true);
    expect(getCheckIn([], [FIRST], '2027-02-11').due).toBe(true);
  });

  it('goes on from when the last one was copied, whenever that was', () => {
    const closed = { startedAt: 1, updatedAt: 1, copiedAt: at(12, 45, 12), closedAt: at(12, 47, 9), step: 'add' };
    const before = sit(12, 45, 7, 60, CALM);
    const sameDay = sit(12, 45, 20, 17);
    const next = sit(12, 46, 7, 60);
    const sessions = [FIRST, before, sameDay, next];
    expect(getCheckIn([closed], sessions, '2027-01-20')).toEqual({
      from: '2027-01-14',
      dueOn: '2027-01-28',
      due: false,
      sessions: [sameDay, next],
      late: [],
    });
    expect(coveredBy(closed, [closed], sessions)).toEqual({
      from: '2026-12-28',
      to: '2027-01-14',
      sessions: [FIRST, before],
    });
    // One in progress changes nothing.
    const open = { startedAt: 2, updatedAt: 2, copiedAt: at(12, 48) };
    expect(getCheckIn([closed, open], sessions, '2027-01-20').sessions).toEqual([sameDay, next]);
  });

  it('brings along the sits added after the last copy that happened before it', () => {
    const closed = { startedAt: 1, updatedAt: 1, copiedAt: at(12, 45, 12), closedAt: at(12, 47, 9), step: 'add' };
    const copied = sit(12, 43, 7, 60, { manual: true, addedAt: at(12, 44) });
    const forgotten = sit(12, 44, 20, 17, { manual: true, addedAt: at(12, 46) });
    const older = sit(12, 40, 20, 17, { manual: true, addedAt: at(12, 46) });
    const next = sit(12, 46, 7, 60, { manual: true, addedAt: at(12, 46, 9) });
    const sessions = [FIRST, copied, forgotten, older, next];
    const period = getCheckIn([closed], sessions, '2027-01-20');
    expect(period.sessions).toEqual([next]);
    expect(period.late).toEqual([older, forgotten]);
    // The check-in after it doesn't bring them again.
    const second = { startedAt: 2, updatedAt: 2, copiedAt: at(12, 60), closedAt: at(12, 60, 1) };
    expect(getCheckIn([closed, second], sessions, '2027-02-20').late).toEqual([]);
  });
});

describe('countPeriod', () => {
  it('counts the days of each part, leaving out the ends without a sit', () => {
    const sessions = [
      sit(12, 1, 20, 17), // first day: only the evening counts
      sit(12, 2, 7, 60),
      sit(12, 2, 8, 30), // two in one morning are one day
      sit(12, 3, 19, 60, { group: true }), // also that day's evening
      sit(12, 5, 1, 10), // after midnight: still the evening of the 4th
      sit(12, 5, 7, 60),
    ];
    const { parts, groups } = countPeriod(sessions, '2026-12-01', '2026-12-05');
    expect(parts).toEqual([
      { part: 'morning', sat: 2, days: 4, minutes: 50 },
      { part: 'evening', sat: 3, days: 4, minutes: 29 },
    ]);
    expect(groups).toBe(1);
  });

  it('puts every sit in exactly one week', () => {
    const sessions = [sit(12, 1, 1, 10), ...Array.from({ length: 15 }, (_, i) => sit(12, 1 + i, 7, 60))];
    const { weeks } = countPeriod(sessions, '2026-12-01', '2026-12-15');
    expect(weeks.map((w) => [w.from, w.to, w.sessions.length])).toEqual([
      ['2026-12-01', '2026-12-07', 8],
      ['2026-12-08', '2026-12-14', 7],
      ['2026-12-15', '2026-12-15', 1],
    ]);
    expect(countPeriod(sessions.slice(0, -1), '2026-12-01', '2026-12-15').weeks).toHaveLength(2);
  });

  it('counts difficulties, which was the main one, and what was done', () => {
    const met = (hour, difficulties, equanimity) => sit(12, 2, hour, 20, log({ difficulties }, { equanimity }));
    const sessions = [
      met(20, [{ id: 'restlessness', did: 'anapana' }, { id: 'pain' }], 4),
      met(20, [{ id: 'pain' }, { id: 'restlessness', did: 'vipassana' }], 2),
      met(7, [{ id: 'restlessness', did: 'anapana' }], 5),
      met(7, [{ id: 'none' }], 5),
    ];
    expect(countDifficulties(sessions)).toEqual([
      {
        id: 'restlessness',
        count: 3,
        main: 2,
        mornings: 1,
        responses: [
          { id: 'anapana', count: 2, equanimity: 4.5 },
          { id: 'vipassana', count: 1, equanimity: 2 },
        ],
      },
      { id: 'pain', count: 2, main: 1, mornings: 0, responses: [] },
    ]);
  });
});

describe('checkInText', () => {
  const sessions = [
    sit(12, 1, 7, 60, log(
      { before: ['sleepy', 'dull'], difficulties: [{ id: 'sleepiness', did: 'harderBreath' }, { id: 'pain' }], after: ['calm'], context: ['sleptBadly'], note: 'Heavy\n\nhead' },
      { equanimity: 3, awareness: 2 }
    )),
    sit(12, 2, 20, 17, log({ before: ['agitated'], difficulties: [{ id: 'restlessness', did: 'anapana' }] }, { equanimity: 4 })),
    sit(12, 3, 19, 60, { group: true, manual: true }),
  ];
  const write = (more) =>
    checkInText({
      period: getCheckIn([], sessions, '2026-12-15'),
      plan: PLAN,
      reflection: { balance: ' Quicker  at work ', kindness: '  ' },
      checkIns: [],
      sessions,
      todayISO: '2026-12-15',
      ...more,
    });

  it('has the limits, the counts, every sit and the reflection', () => {
    const text = write().replaceAll('\u202f', ' ');
    expect(text).toMatch(/^You help me notice patterns in my Vipassana practice/);
    expect(text).toContain('For the Benefit of Many');
    expect(text).toContain('MY PRACTICE, Dec 1 to Dec 15');
    expect(text).toContain('- My sitting plan: 60 min in the morning, 17 min in the evening, 1 group sitting a week.');
    expect(text).toContain('- Mornings: I sat on 1 of 14 days, 60 min on average.');
    expect(text).toContain('- Evenings: I sat on 2 of 13 days, 39 min on average.');
    expect(text).toContain('- Group sittings: 1.');
    expect(text).toContain('- 1 of 3 sits has no log.');
    expect(text).toContain('- Equanimity 3.5 on average. Awareness 2.0 on average.');
    expect(text).toContain('- Mind before. Mornings: sleepy 1, dull 1. Evenings: agitated 1.');
    expect(text).toContain('- Dec 1 to Dec 7: 3 sits, 2h 17m. Equanimity 3.5 on average.');
    expect(text).toContain('- Restlessness: 1 sit, the main one in 1. 0 in the morning, 1 in the evening. What I did: switched to Anapana (1, equanimity 4.0).');
    expect(text).toContain(
      '- Tue, Dec 1, 7:00 AM, morning, 60 min. Mind before: sleepy, dull. Difficulties: sleepiness (breathed slightly harder), pain. ' +
        'Equanimity 3, Awareness 2. Mind after: calm. Day: slept badly. Note: "Heavy head"'
    );
    expect(text).toContain('- Thu, Dec 3, 7:00 PM, evening, 60 min, group sitting. Not logged');
    expect(text).toContain('regain your balance? Quicker at work');
    expect(text).not.toContain('kinder and more helpful to others?');
    expect(text).not.toContain('EARLIER CHECK-INS');
    expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it('sums up the earlier check-ins, the latest first', () => {
    const closed = (startedAt, day, evening) => ({
      startedAt,
      updatedAt: 1,
      copiedAt: at(12, day, 23),
      closedAt: at(12, day + 1),
      step: 'add',
      plan: { ...PLAN, evening },
      reflection: { sila: `sila ${day}` },
    });
    const checkIns = [closed(1, 1, 15), closed(2, 2, 16)];
    const text = write({ period: getCheckIn(checkIns, sessions, '2026-12-15'), checkIns });
    const earlier = text.slice(text.indexOf('EARLIER CHECK-INS'));
    expect(earlier.indexOf('Dec 1 – Dec 2')).toBeLessThan(earlier.indexOf('Dec 1 – Dec 1'));
    expect(earlier).toContain('16 min in the evening');
    expect(earlier).toContain('- Difficulties: restlessness 1.');
    expect(earlier).toContain('How was your sila? sila 2');
    expect(earlier).toContain('Next step I chose: add a minute.');
    expect(text.slice(0, text.indexOf('EARLIER'))).not.toContain('Note:');
  });

  it.each([
    ['en', 'SITS FROM BEFORE THIS PERIOD, ADDED SINCE (not counted above)', 'Note: "Forgot this one"'],
    ['es', 'SESIONES DE ANTES DE ESTE PERIODO, AÑADIDAS DESPUÉS (no están en las cuentas de arriba)', 'Nota: "Forgot this one"'],
  ])('lists a sit added late apart from the counts (%s)', (language, heading, note) => {
    useLanguageStore.setState({ language });
    const forgotten = sit(11, 28, 20, 45, {
      manual: true,
      addedAt: at(12, 9),
      ...log({ note: 'Forgot this one', difficulties: [{ id: 'doubt' }] }),
    });
    const checkIns = [{ startedAt: 1, updatedAt: 1, copiedAt: at(11, 30), closedAt: at(11, 30, 1) }];
    const all = [...sessions, forgotten];
    const period = getCheckIn(checkIns, all, '2026-12-15');
    const text = write({ period, checkIns, sessions: all });
    const [before, after] = text.split(`${heading}\n`);
    expect(after.split('\n\n')[0]).toContain(note);
    expect(before).not.toContain('Forgot this one');
    // Its difficulty and its minutes are not added to this period's.
    expect(before).not.toMatch(/Doubt|Duda|45/);
  });

  it('works without any sits', () => {
    const period = { from: '2026-12-01', dueOn: '2026-12-15', due: true, sessions: [], late: [] };
    const text = write({ period, sessions: [], reflection: undefined });
    expect(text).toContain('No sits recorded.');
    expect(text).not.toMatch(/EVERY SIT|undefined|null|NaN/);
  });

  it('is all in Spanish when the app is', () => {
    useLanguageStore.setState({ language: 'es' });
    const text = write().replaceAll('\u00a0', ' ');
    expect(text).toContain(es.checkInText.instructions[0]);
    expect(text).toContain('MI PRÁCTICA, del 1 dic al 15 dic');
    expect(text).toContain('- Tardes: medité 2 de 13 días, 39 min en promedio.');
    expect(text).toContain('Dificultades: sueño (respiré un poco más fuerte), dolor');
    expect(text).not.toMatch(/\b(sits?|Mind|Morning|evening|average)\b/);
  });
});

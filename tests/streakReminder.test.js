import {
  fillPhrase,
  phrasesFor,
  pickPhrase,
  planReminder,
} from '../src/utils/streakReminder';
import { offsetDate } from '../src/utils/streak';
import { getStrings } from '../src/i18n';

const idsOf = (group) => getStrings().reminders[group].map((_, i) => `${group}.${i}`);
const ENCOURAGEMENT = idsOf('encouragement');
const STREAK_REMINDER = idsOf('streak');
const MILESTONE = idsOf('milestone');

const run = (days, lastDate) =>
  Array.from({ length: days }, (_, i) => ({ date: offsetDate(lastDate, -i), duration: 10 }));
const at = (iso) => new Date(iso);

describe('phrasesFor', () => {
  it.each([
    [0, []],
    [5, []],
    [6, ENCOURAGEMENT],
    [14, ENCOURAGEMENT],
    [15, STREAK_REMINDER],
    [16, ENCOURAGEMENT],
    [17, STREAK_REMINDER],
    [29, MILESTONE],
    [30, ENCOURAGEMENT],
    [49, MILESTONE],
    [99, MILESTONE],
    [364, MILESTONE],
  ])('streak of %i', (streak, expected) => {
    expect(phrasesFor(streak)).toEqual(expected);
  });
});

describe('phrases', () => {
  it('never picks the previous phrase, and can pick every other one', () => {
    const seen = new Set();
    for (let i = 0; i < 500; i++) seen.add(pickPhrase(8, ENCOURAGEMENT[2]));
    expect(seen).toEqual(new Set(ENCOURAGEMENT.filter((_, i) => i !== 2)));
  });

  it('fills in the numbers and leaves no placeholder', () => {
    expect(fillPhrase(STREAK_REMINDER[3], 17)).toBe(
      "17 days didn't happen by accident. Sit tonight and make it 18."
    );
    for (const p of [...ENCOURAGEMENT, ...STREAK_REMINDER, ...MILESTONE]) {
      expect(fillPhrase(p, 29)).not.toMatch(/[{}]/);
    }
  });
});

describe('planReminder', () => {
  it('plans tomorrow at 8 PM when the user meditated today', () => {
    expect(planReminder(run(6, '2026-12-23'), at('2026-12-23T09:00:00'))).toEqual({
      date: '2026-12-24',
      timestamp: at('2026-12-24T20:00:00').getTime(),
      streak: 6,
    });
  });

  it('plans tonight when the last session was yesterday', () => {
    const plan = planReminder(run(9, '2026-12-22'), at('2026-12-23T19:59:59'));
    expect(plan).toMatchObject({ date: '2026-12-23', streak: 9 });
  });

  it('plans nothing from 8 PM on, or once the streak is lost', () => {
    expect(planReminder(run(9, '2026-12-22'), at('2026-12-23T20:00:00'))).toBeNull();
    expect(planReminder(run(9, '2026-12-20'), at('2026-12-23T09:00:00'))).toBeNull();
  });

  it('plans nothing without sessions or with 5 days', () => {
    expect(planReminder([], at('2026-12-23T09:00:00'))).toBeNull();
    expect(planReminder(run(5, '2026-12-23'), at('2026-12-23T09:00:00'))).toBeNull();
  });

  it('counts days, not sessions, and ignores older runs', () => {
    const now = at('2026-12-23T09:00:00');
    expect(planReminder([...run(5, '2026-12-23'), ...run(5, '2026-12-23')], now)).toBeNull();
    expect(planReminder([...run(3, '2026-12-23'), ...run(20, '2026-12-10')], now)).toBeNull();
  });

  it('crosses the end of the year', () => {
    const plan = planReminder(run(7, '2026-12-31'), at('2026-12-31T22:00:00'));
    expect(plan.timestamp).toBe(at('2027-01-01T20:00:00').getTime());
  });
});

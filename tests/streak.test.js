import { computeStreakFromSessions } from '../src/utils/streak';

const sessionsOn = (...dates) => dates.map((date) => ({ date, duration: 10 }));
const TODAY = '2026-05-01';

describe('computeStreakFromSessions', () => {
  it('no sessions → zero streak', () => {
    expect(computeStreakFromSessions([], TODAY)).toEqual({ current: 0, longest: 0 });
  });

  it('first session ever → streak = 1', () => {
    expect(computeStreakFromSessions(sessionsOn(TODAY), TODAY)).toEqual({ current: 1, longest: 1 });
  });

  it('counts consecutive days, across a month boundary', () => {
    const sessions = sessionsOn('2026-04-29', '2026-04-30', TODAY);
    expect(computeStreakFromSessions(sessions, TODAY)).toEqual({ current: 3, longest: 3 });
  });

  it('keeps the streak when the last session was yesterday', () => {
    const sessions = sessionsOn('2026-04-29', '2026-04-30');
    expect(computeStreakFromSessions(sessions, TODAY)).toEqual({ current: 2, longest: 2 });
  });

  it('drops to 0 after a full day without a session', () => {
    const sessions = sessionsOn('2026-04-28', '2026-04-29');
    expect(computeStreakFromSessions(sessions, TODAY)).toEqual({ current: 0, longest: 2 });
  });

  it('resets to 1 when there is a gap day, keeping the longest run', () => {
    const sessions = sessionsOn('2026-04-27', '2026-04-28', '2026-04-29', TODAY);
    expect(computeStreakFromSessions(sessions, TODAY)).toEqual({ current: 1, longest: 3 });
  });

  it('same-day double session does not double-count', () => {
    const sessions = sessionsOn('2026-04-30', TODAY, TODAY);
    expect(computeStreakFromSessions(sessions, TODAY)).toEqual({ current: 2, longest: 2 });
  });
});

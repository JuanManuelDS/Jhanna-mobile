import { contextFor, sitPartOf, toggleWord } from '../src/utils/sitLog';

// A sit in December 2026 that started at that hour.
function sit(day, hour, duration, log) {
  const timestamp = new Date(2026, 11, day, hour).getTime() + duration * 60000;
  return { date: `2026-12-0${day}`, duration, timestamp, log };
}

describe('words', () => {
  it('keep the order they were tapped in, up to three', () => {
    expect(toggleWord(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    expect(toggleWord(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c']);
    expect(toggleWord(['a', 'b', 'c'], 'a')).toEqual(['b', 'c']);
    expect(toggleWord(['a', 'b', 'c'], 'none', { alone: 'none' })).toEqual(['none']);
    expect(toggleWord(['none'], 'a', { alone: 'none' })).toEqual(['a']);
  });

  it('for the day follow the time of the sit, and never hide a chosen one', () => {
    expect(contextFor(sit(1, 7, 60))).toContain('sleptBadly');
    expect(contextFor(sit(1, 7, 60))).not.toContain('workedALot');
    expect(contextFor(sit(1, 15, 20))).toContain('workedALot');
    expect(contextFor(sit(1, 20, 20, { context: ['sleptWell'] }))).toContain('sleptWell');
  });

  it('split the day at noon and at four in the morning', () => {
    const parts = [3, 4, 11, 12, 22].map((hour) => sitPartOf(sit(1, hour, 10)));
    expect(parts).toEqual(['evening', 'morning', 'morning', 'evening', 'evening']);
  });
});

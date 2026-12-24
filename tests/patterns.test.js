import { compareGroups, getPatterns, lengthBands } from '../src/utils/patterns';

// 2026-12-23 is a Wednesday, so its week began on Monday the 21st.
const TODAY = '2026-12-23';

const iso = (daysAgo) => {
  const d = new Date(`${TODAY}T12:00:00`);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function sit(daysAgo, ratings, { duration = 30, hour = 7 } = {}) {
  const date = iso(daysAgo);
  const start = new Date(`${date}T00:00:00`);
  start.setHours(hour);
  return {
    date,
    duration,
    timestamp: start.getTime() + duration * 60000,
    ...(ratings ? { ratings, ratedAt: 1 } : {}),
  };
}

// `count` daily sits, newest first, each made by `make(index)`.
const daily = (count, make) => Array.from({ length: count }, (_, i) => sit(i, ...make(i)));
const find = (group, title) => group.patterns.find((p) => p.title === title);
const summary = (pattern) => pattern.bars.map((b) => [b.label, b.value, b.count, b.highlight]);

describe('compareGroups', () => {
  const group = (label, ...scores) => ({ label, scores });

  it('picks the best group when the difference is clear', () => {
    const { best, lowest, bars } = compareGroups([group('a', 4, 5, 4, 5), group('b', 2, 3, 2, 3)]);
    expect([best.label, lowest.label]).toEqual(['a', 'b']);
    expect(bars[0]).toMatchObject({ value: '4.5', share: 0.9, highlight: true, count: '4 sits' });
    expect(bars[1].highlight).toBe(false);
  });

  it('finds nothing in a small difference, however many sits show it', () => {
    const many = (score) => Array(200).fill(score);
    const { best } = compareGroups([group('a', ...many(4), ...many(4), ...many(5)), group('b', ...many(4))]);
    expect(best).toBeNull();
  });

  it('finds nothing in a big difference that comes from a few odd sits', () => {
    const { best, bars } = compareGroups([group('a', 5, 5, 1, 5), group('b', 1, 5, 2, 4)]);
    expect(bars.map((b) => b.value)).toEqual(['4.0', '3.0']);
    expect(best).toBeNull();
  });

  it('leaves out groups with fewer than four sits', () => {
    expect(compareGroups([group('a', 5, 5, 5, 5), group('b', 1, 1, 1)])).toBeNull();
    expect(
      compareGroups([group('a', 5, 5, 5, 5), group('b', 1, 1, 1), group('c', 3, 3, 3, 3)]).bars
    ).toHaveLength(2);
  });

  it('rarely sees a pattern in random scores', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const scores = (n) => Array.from({ length: n }, () => 1 + Math.floor(random() * 5));
    const falseAlarms = (groups, size) =>
      Array.from({ length: 1000 }, () =>
        compareGroups(Array.from({ length: groups }, (_, i) => group(String(i), ...scores(size))))
      ).filter((r) => r.best).length / 1000;
    for (const groups of [2, 3, 7]) {
      for (const size of [5, 12]) expect(falseAlarms(groups, size)).toBeLessThan(0.08);
    }
  });
});

describe('lengthBands', () => {
  it('splits evenly at round marks that fit the lengths', () => {
    expect(lengthBands([20, 20, 20, 20, 27, 27, 27, 27, 45, 45, 45, 45])).toEqual([25, 30]);
    expect(lengthBands([60, 60, 60, 60, 75, 75, 75, 75, 90, 90, 90, 90])).toEqual([65, 80]);
  });

  it('falls back to two groups, or none when the lengths are alike', () => {
    expect(lengthBands([10, 10, 10, 10, 10, 30, 30, 30, 30, 30])).toEqual([15]);
    expect(lengthBands(Array(12).fill(30))).toEqual([]);
    expect(lengthBands([...Array(12).fill(30), 60])).toEqual([]);
  });
});

describe('getPatterns', () => {
  it('waits for ten scored sits, not counting the others', () => {
    expect(getPatterns([], TODAY)).toEqual({ scored: 0, missing: 10 });
    const sessions = [
      ...daily(9, () => [{ focus: 4 }]),
      ...Array.from({ length: 20 }, (_, i) => sit(i + 9)),
      sit(40, {}),
    ];
    expect(getPatterns(sessions, TODAY)).toEqual({ scored: 9, missing: 1 });
    expect(getPatterns([...sessions, sit(41, { body: 1 })], TODAY).missing).toBe(0);
  });

  it('compares lengths and times of day for the chosen score', () => {
    const { byScore } = getPatterns(
      daily(16, (i) => {
        const long = i % 2 === 0;
        return [{ focus: long ? 5 : 3, body: 3 }, { duration: long ? 45 : 20, hour: long ? 6 : 21 }];
      }),
      TODAY
    );
    const length = find(byScore.focus, 'Session length');
    expect(length.headline).toBe('Focus comes easier in sits of 25 min or more');
    expect(summary(length)).toEqual([
      ['Under 25 min', '3.0', '8 sits', false],
      ['25 min or more', '5.0', '8 sits', true],
    ]);
    const time = find(byScore.focus, 'Time of day');
    expect(time.headline).toBe('Focus comes easier in the morning');
    expect(summary(time).map(([label]) => label)).toEqual(['Morning', 'Evening']);
    expect(find(byScore.body, 'Session length').headline).toBe(
      'Length makes no clear difference to your body score'
    );
    expect(byScore.metta).toEqual({
      patterns: [],
      waiting: ['Trend', 'Session length', 'Time of day', 'Regularity', 'Day of the week'],
    });
  });

  it('names a middle length when that one is best', () => {
    const lengths = [20, 27, 45];
    const { byScore } = getPatterns(
      daily(18, (i) => [{ metta: i % 3 === 1 ? 5 : 2 }, { duration: lengths[i % 3] }]),
      TODAY
    );
    expect(find(byScore.metta, 'Session length').headline).toBe('Metta comes easier in sits of 25 to 29 min');
  });

  it('compares sits after a sit the day before with sits after a break', () => {
    // Pairs of days with a day off between them. The first day of all is in neither group.
    const days = Array.from({ length: 18 }, (_, i) => i).filter((i) => i % 3 !== 2);
    const { byScore } = getPatterns(
      days.map((i) => sit(i, { focus: i % 3 === 0 ? 5 : 2 })),
      TODAY
    );
    const pattern = find(byScore.focus, 'Regularity');
    expect(pattern.headline).toBe('Focus comes easier when you also sat the day before');
    expect(summary(pattern)).toEqual([
      ['Sat the day before', '5.0', '6 sits', true],
      ['After a day off or more', '2.0', '5 sits', false],
    ]);
  });

  it('counts an unscored sit the day before as practice', () => {
    const sessions = Array.from({ length: 24 }, (_, i) => sit(i, i % 2 ? null : { focus: 3 }));
    expect(getPatterns(sessions, TODAY).byScore.focus.waiting).toContain('Regularity');
  });

  it('compares weekdays once each has enough sits', () => {
    // i % 7 === 4 is a Saturday, 2 a Monday.
    const make = (i) => [{ focus: { 4: 5, 2: 1 }[i % 7] ?? 3 }];
    expect(getPatterns(daily(21, make), TODAY).byScore.focus.waiting).toContain('Day of the week');
    const pattern = find(getPatterns(daily(28, make), TODAY).byScore.focus, 'Day of the week');
    expect(pattern.headline).toBe('Best on Saturdays, lowest on Mondays');
    expect(pattern.bars.map((b) => b.label)[0]).toBe('Monday');
    expect(pattern.bars).toHaveLength(7);
  });

  it('says nothing about weekdays while only a few of them have enough sits', () => {
    const { byScore } = getPatterns(daily(23, (i) => [{ focus: i % 7 === 0 ? 5 : 2 }]), TODAY);
    expect(byScore.focus.waiting).toContain('Day of the week');
  });

  it('shows weekly averages and whether they rise or fall', () => {
    // 17 days cover this week and the two before it.
    const rising = getPatterns(daily(17, (i) => [{ focus: i < 3 ? 5 : 3, body: 4 }]), TODAY);
    const trend = find(rising.byScore.focus, 'Trend');
    expect(trend.weeks).toEqual([
      { label: 'Dec 7', average: 3 },
      { label: 'Dec 14', average: 3 },
      { label: 'Dec 21', average: 5 },
    ]);
    // Three sits this week are too few to call it a rise.
    expect(trend.headline).toBe('Your focus scores, week by week');
    const steady = getPatterns(daily(24, () => [{ body: 4 }]), TODAY);
    expect(find(steady.byScore.body, 'Trend').headline).toBe('Your body scores are steady');

    const long = getPatterns(daily(80, (i) => [{ focus: i < 24 ? 5 : 3, metta: i < 24 ? 2 : 4 }]), TODAY).byScore;
    expect(find(long.focus, 'Trend').weeks).toHaveLength(8);
    expect(find(long.focus, 'Trend').headline).toBe('Your focus scores are rising');
    expect(find(long.focus, 'Trend').foot).toBe('Average per week. 5.0 in the last 4 weeks, 3.0 before.');
    expect(find(long.metta, 'Trend').headline).toBe('Your metta scores are lower lately');
  });

  it('leaves a gap for weeks without scores, and needs two weeks with them', () => {
    const recent = Array.from({ length: 5 }, (_, i) => sit(i, { focus: 4 }));
    const older = Array.from({ length: 6 }, (_, i) => sit(i + 17, { focus: 4 }));
    const { weeks } = find(getPatterns([...recent, ...older], TODAY).byScore.focus, 'Trend');
    expect(weeks.map((w) => w.average)).toEqual([4, null, 4, 4]);
    const oneWeek = Array.from({ length: 12 }, (_, i) => sit(0, { focus: 4 }, { hour: 6 + i }));
    expect(getPatterns(oneWeek, TODAY).byScore.focus.waiting).toContain('Trend');
  });

  it('links metta to focus, and focus to body', () => {
    const { between } = getPatterns(
      daily(12, (i) => [i % 2 ? { focus: 4, body: 2, metta: 5 } : { focus: 2, body: 5, metta: 2 }]),
      TODAY
    );
    const metta = find(between, 'Focus and metta');
    expect(metta.headline).toBe('Metta is easier when you were focused');
    expect(summary(metta)).toEqual([
      ['When focus was 4 or 5', '5.0', '6 sits', true],
      ['When focus was 3 or less', '2.0', '6 sits', false],
    ]);
    expect(find(between, 'Body and focus').headline).toBe('Focus is easier when you feel your body less');
  });

  it('says how many sits scored high on everything, and what they share', () => {
    const { between } = getPatterns(
      daily(12, (i) =>
        i < 5
          ? [{ focus: 4, body: 5, metta: 4 }, { duration: 40, hour: 6 }]
          : [{ focus: 4, body: 5, metta: 3 }, { duration: 20, hour: 20 }]
      ),
      TODAY
    );
    expect(find(between, 'Your fullest sits')).toMatchObject({
      headline: '5 of 12 sits scored 4 or 5 on everything',
      detail: 'They lasted 40 min on average, the others 20 min. All 5 started in the morning.',
    });
    const none = getPatterns(daily(10, () => [{ focus: 1, body: 1, metta: 1 }]), TODAY);
    expect(find(none.between, 'Your fullest sits').headline).toBe('No sit has scored 4 or 5 on everything yet');
  });

  it('finds the score that changes most from one sit to the next', () => {
    const { between } = getPatterns(
      daily(10, (i) => [{ focus: 3, body: i % 2 ? 5 : 1, metta: i % 2 ? 4 : 3 }]).reverse(),
      TODAY
    );
    const pattern = find(between, 'Steadiness');
    expect(pattern.headline).toBe('Body changes most from sit to sit');
    expect(pattern.bars.map((b) => [b.value, b.share])).toEqual([['0.0', 0], ['4.0', 1], ['1.0', 0.25]]);
    const same = getPatterns(daily(10, () => [{ focus: 3, body: 3, metta: 3 }]), TODAY);
    expect(find(same.between, 'Steadiness').headline).toBe('Your scores change about as much as each other');
  });

  it('reads scores from the short-lived 1 to 10 scale as 1 to 5', () => {
    const scores = { focus: 9, body: 8, metta: 7 };
    const { between } = getPatterns(daily(10, () => [{ ...scores, outOf: 10 }]), TODAY);
    expect(find(between, 'Your fullest sits').headline).toBe('10 of 10 sits scored 4 or 5 on everything');
  });

  it('does not change the sessions it reads', () => {
    const sessions = daily(30, (i) => [{ focus: 1 + (i % 5), body: 3, metta: 4 }]);
    const before = JSON.stringify(sessions);
    getPatterns(sessions, TODAY);
    expect(JSON.stringify(sessions)).toBe(before);
  });
});

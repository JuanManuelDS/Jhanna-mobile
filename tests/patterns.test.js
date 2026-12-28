import { compareGroups, getPatterns, lengthMarks } from '../src/utils/patterns';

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
const clear = (sessions, name) => getPatterns(sessions, TODAY).clear.find((p) => p.name === name);
const unclear = (sessions, name) => getPatterns(sessions, TODAY).unclear.find((p) => p.name === name)?.detail;
const EVENING = { hour: 20 };

describe('compareGroups', () => {
  const group = (name, ...values) => ({ name, values });

  const many = (score, n) => Array(n).fill(score);
  const verdict = (...groups) => compareGroups(groups)?.verdict;

  it('finds a big difference', () => {
    expect(compareGroups([group('a', 2, 2, 3, 2), group('b', 5, 4, 5, 5)])).toMatchObject({
      verdict: 'clear',
      group: { name: 'b' },
      average: 4.75,
      rest: { name: 'a' },
      restAverage: 2.25,
      higher: true,
    });
  });

  it('names the group that stands apart, not simply the highest', () => {
    const groups = [group('a', ...many(4, 9), 5), group('b', ...many(4, 9), 5), group('c', ...many(2, 9), 3)];
    const result = compareGroups(groups);
    expect(result).toMatchObject({ verdict: 'clear', group: { name: 'c' }, rest: null, higher: false });
    expect(result.average).toBeCloseTo(2.1);
    expect(result.restAverage).toBeCloseTo(4.1);
  });

  it('is not fooled by a few odd sits, or by a few equal ones', () => {
    expect(verdict(group('a', 5, 5, 1, 5), group('b', 1, 5, 2, 4))).toBe('unsure');
    expect(verdict(group('a', 4, 4, 4), group('b', 3, 3, 3))).toBe('unsure');
  });

  it('only says groups are the same with enough sits to be sure of it', () => {
    // A gap of 1.2 that is not proven yet is not "about the same".
    expect(verdict(group('a', 5, 5, 4, 5, 3), group('b', 2, 4, 3, 5, 2))).toBe('unsure');
    // No gap at all, but few and very different scores.
    expect(verdict(group('a', 1, 3, 5), group('b', 1, 3, 5))).toBe('unsure');
    expect(verdict(group('a', ...many(3, 20), ...many(4, 20)), group('b', ...many(3, 22), ...many(4, 18)))).toBe('same');
  });

  it('does not name a small difference, however many sits show it', () => {
    expect(verdict(group('a', ...many(4, 400), ...many(5, 200)), group('b', ...many(4, 600)))).toBe('same');
  });

  it('needs two groups of three sits, but counts smaller ones among the others', () => {
    expect(compareGroups([group('a', 5, 5, 5), group('b', 1, 1)])).toBeNull();
    const result = compareGroups([group('a', 5, 5, 5, 5), group('b', 1, 1), group('c', 2, 2, 2, 2)]);
    expect(result).toMatchObject({ verdict: 'clear', group: { name: 'a' }, rest: null });
    expect(result.restAverage).toBeCloseTo(10 / 6);
  });
});

it('random scores rarely look like a pattern', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const score = () => 2 + Math.floor(random() * 4);
  const lengths = [20, 30, 45];
  for (const days of [8, 20, 60]) {
    let fooled = 0;
    for (let run = 0; run < 150; run++) {
      const sessions = daily(days, () => [
        { equanimity: score(), awareness: score() },
        { hour: random() < 0.6 ? 7 : 20, duration: lengths[Math.floor(random() * 3)] },
      ]);
      // Any of the eight statistics, for either of the two scores.
      if (getPatterns(sessions, TODAY).clear.length) fooled++;
    }
    expect(fooled / 150).toBeLessThan(0.25);
  }
});

describe('lengthMarks', () => {
  it('splits evenly at round marks that fit the lengths', () => {
    expect(lengthMarks([20, 20, 20, 27, 27, 27, 45, 45, 45])).toEqual([25, 30]);
    expect(lengthMarks([60, 60, 60, 75, 75, 75, 90, 90, 90])).toEqual([65, 80]);
  });

  it('falls back to two groups, or none when the lengths are alike', () => {
    expect(lengthMarks([10, 10, 10, 10, 30, 30, 30, 30])).toEqual([15]);
    expect(lengthMarks([...Array(12).fill(30), 60])).toEqual([]);
    expect(lengthMarks([])).toEqual([]);
  });
});

describe('getPatterns', () => {
  it('waits for five scored sits, not counting the others', () => {
    expect(getPatterns([], TODAY)).toEqual({ missing: 5, clear: [], unclear: [] });
    const four = [...daily(4, () => [{ equanimity: 4 }]), sit(9), sit(10, {})];
    expect(getPatterns(four, TODAY).missing).toBe(1);
    const { missing, clear: found, unclear: rest } = getPatterns([...four, sit(11, { awareness: 1 })], TODAY);
    expect(missing).toBe(0);
    expect(found.length + rest.length).toBe(8);
  });

  it('puts the scores that share a pattern in one sentence', () => {
    const sessions = daily(16, (i) =>
      i % 2 ? [{ equanimity: 4, awareness: 5 }] : [{ equanimity: 2, awareness: 3 }, EVENING]
    );
    expect(clear(sessions, 'Time of day')).toEqual({
      name: 'Time of day',
      icon: 'weather-sunny',
      title: 'You’re more equanimous in the morning',
      detail: 'Equanimity 4.0 in the morning, 2.0 in the evening. Awareness 5.0 and 3.0.',
    });
  });

  it('spells it out when two scores point in opposite directions', () => {
    const sessions = daily(16, (i) => (i % 2 ? [{ equanimity: 5, awareness: 2 }] : [{ equanimity: 2, awareness: 5 }, EVENING]));
    expect(clear(sessions, 'Time of day')).toMatchObject({
      title: 'You’re more equanimous in the morning',
      detail: 'Equanimity 5.0 in the morning, 2.0 in the evening. Awareness 5.0 in the evening, 2.0 in the morning.',
    });
  });

  it('says that evenings are harder when mornings and afternoons are alike', () => {
    const sessions = daily(30, (i) => [{ equanimity: i % 3 === 2 ? 2 : 4 }, { hour: [7, 14, 20][i % 3] }]);
    expect(clear(sessions, 'Time of day')).toMatchObject({
      icon: 'weather-sunset',
      title: 'You’re less equanimous in the evening',
      detail: 'Equanimity 2.0 in the evening, 4.0 at other times.',
    });
  });

  it('says why a time of day is not shown', () => {
    const halves = (count, scores) => daily(count, (i) => [{ equanimity: scores[i % scores.length] }, { hour: i % 2 ? 7 : 20 }]);
    expect(unclear(daily(12, () => [{ equanimity: 3 }]), 'Time of day')).toMatch(/^Needs/);
    expect(unclear(halves(40, [3]), 'Time of day')).toMatch(/about the same/);
    // Mornings average 4.4 and evenings 3.2, with five sits each.
    expect(unclear(halves(10, [2, 5, 4, 5, 3, 4, 5, 5, 2, 3]), 'Time of day')).toMatch(/^Can’t tell yet/);
  });

  it('only calls it the same when that is sure for every score', () => {
    const sessions = daily(40, (i) => [{ equanimity: 3, ...(i < 6 ? { awareness: 1 + (i % 5) } : {}) }, { hour: i % 2 ? 7 : 20 }]);
    expect(unclear(sessions, 'Time of day')).toMatch(/^Can’t tell yet/);
  });

  it('compares lengths', () => {
    const lengths = [20, 27, 45];
    const sessions = (scores) => daily(30, (i) => [{ equanimity: scores[i % 3] }, { duration: lengths[i % 3] }]);
    const length = (...scores) => clear(sessions(scores), 'Session length');
    expect(length(2, 2, 5)).toMatchObject({
      title: 'You’re more equanimous in longer sits',
      detail: 'Equanimity 5.0 from 30 min on, 2.0 under 30 min.',
    });
    expect(length(2, 5, 5)).toMatchObject({
      title: 'You’re less equanimous in shorter sits',
      detail: 'Equanimity 2.0 under 25 min, 5.0 from 25 min on.',
    });
    expect(length(2, 5, 2)).toMatchObject({
      title: 'You’re more equanimous in sits of 25 to 29 min',
      detail: 'Equanimity 5.0 from 25 to 29 min, 2.0 in other sits.',
    });
  });

  it('compares sits after a sit the day before with sits after a break', () => {
    // Pairs of days with a day off between them.
    const days = Array.from({ length: 18 }, (_, i) => i).filter((i) => i % 3 !== 2);
    expect(clear(days.map((i) => sit(i, { equanimity: i % 3 ? 2 : 5 })), 'Regularity')).toMatchObject({
      title: 'You’re more equanimous when you sat the day before',
      detail: 'Equanimity 5.0 after sitting the day before, 2.0 after a day off.',
    });
    // An unscored sit the day before is practice too, so there are no days off here.
    const everyDay = Array.from({ length: 24 }, (_, i) => sit(i, i % 2 ? null : { equanimity: 3 }));
    expect(unclear(everyDay, 'Regularity')).toMatch(/^Needs/);
  });

  it('does not count a second sit as one after a day off', () => {
    // Every third day off. The day after it has a good first sit and a bad second one.
    const days = Array.from({ length: 30 }, (_, i) => i).filter((i) => i % 3 !== 2);
    const sessions = days.flatMap((i) =>
      i % 3 ? [sit(i, { equanimity: 5 }), sit(i, { equanimity: 1 }, EVENING)] : [sit(i, { equanimity: 3 })]
    );
    expect(clear(sessions, 'Regularity')).toMatchObject({
      title: 'You’re more equanimous after a day off',
      detail: 'Equanimity 5.0 after a day off, 3.0 after sitting the day before.',
    });
  });

  it('compares weekdays once most of them have enough sits', () => {
    // i % 7 === 4 is a Saturday.
    const make = (i) => [{ awareness: i % 7 === 4 ? 5 : 3 }];
    expect(unclear(daily(16, make), 'Day of the week')).toMatch(/^Needs/);
    expect(clear(daily(42, make), 'Day of the week')).toMatchObject({
      title: 'Your awareness is steadier on Saturdays',
      detail: 'Awareness 5.0 on Saturdays, 3.0 on other days.',
    });
  });

  it('says whether scores rise or fall over the last weeks', () => {
    const sessions = daily(80, (i) => [{ equanimity: i < 24 ? 5 : 3, awareness: i < 24 ? 2 : 4 }]);
    expect(clear(sessions, 'Trend')).toMatchObject({
      icon: 'trending-up',
      title: 'Your equanimity is growing',
      detail: 'Equanimity 5.0 in the last 4 weeks, 3.0 before. Awareness 4.0 before, 2.0 in the last 4 weeks.',
    });
    expect(clear(daily(80, (i) => [{ awareness: i < 24 ? 1 : 4 }]), 'Trend')).toMatchObject({
      icon: 'trending-down',
      title: 'Your awareness is less steady lately',
    });
    expect(unclear(daily(60, () => [{ equanimity: 4 }]), 'Trend')).toMatch(/steady/);
    expect(unclear(daily(30, (i) => [{ equanimity: 2 + (i % 4) }]), 'Trend')).toMatch(/^Can’t tell yet/);
    expect(unclear(Array.from({ length: 6 }, (_, i) => sit(0, { equanimity: 4 }, { hour: 6 + i })), 'Trend')).toMatch(/^Needs/);
  });

  it('sees a slow rise that the last eight weeks alone would miss', () => {
    // From 2 to 4 over six months, with scores a point up or down around it.
    const sessions = daily(180, (i) => [{ equanimity: Math.round(4 - i / 90) + (i % 3) - 1 }]);
    expect(clear(sessions, 'Trend')).toMatchObject({
      title: 'Your equanimity is growing',
      detail: expect.stringMatching(/^Equanimity 3\.\d in the last 13 weeks, 2\.\d before\.$/),
    });
  });

  it('puts a recent change before an older one', () => {
    // Better than long ago, but worse than a month ago.
    const sessions = daily(180, (i) => [{ equanimity: i < 24 ? 3 : i < 90 ? 5 : 1 }]);
    expect(clear(sessions, 'Trend')).toMatchObject({
      title: 'Your equanimity is lower lately',
      detail: 'Equanimity 5.0 before, 3.0 in the last 4 weeks.',
    });
  });

  it('leaves out of the trend what is older than six months', () => {
    const sessions = Array.from({ length: 20 }, (_, i) => sit(i < 10 ? i : i + 200, { equanimity: i < 10 ? 5 : 1 }));
    expect(clear(sessions, 'Trend')).toBeUndefined();
  });

  it('links equanimity to awareness', () => {
    const link = (high, low) =>
      clear(
        daily(12, (i) => [i % 2 ? { awareness: 4, equanimity: high } : { awareness: 2, equanimity: low }]),
        'Awareness and equanimity'
      );
    expect(link(5, 2)).toMatchObject({
      title: 'You’re more equanimous when your awareness is steady',
      detail: 'Equanimity 5.0 when awareness is 4 or 5, 2.0 when it is lower.',
    });
    expect(link(2, 5)).toMatchObject({
      title: 'You’re more equanimous when your awareness is less steady',
      detail: 'Equanimity 2.0 when awareness is 4 or 5, 5.0 when it is lower.',
    });
  });

  it('says what sets the most balanced sits apart', () => {
    const high = { equanimity: 4, awareness: 5 };
    const low = { equanimity: 4, awareness: 3 };
    expect(clear(daily(14, (i) => (i < 6 ? [high] : [low, EVENING])), 'Your most balanced sits')).toMatchObject({
      title: 'Your most balanced sits are mostly in the morning',
      detail: '6 of 14 sits scored 4 or 5 on both, all of them in the morning.',
    });
    expect(
      clear(daily(14, (i) => (i < 6 ? [high, { duration: 45 }] : [low, { duration: 20 }])), 'Your most balanced sits')
    ).toMatchObject({
      title: 'Your most balanced sits are the longer ones',
      detail: '6 of 14 sits scored 4 or 5 on both. They last 45 min on average, the others 20.',
    });
  });

  it('does not credit the morning for the most balanced sits when every sit is in the morning', () => {
    const sessions = daily(14, (i) => [{ equanimity: 4, awareness: i < 6 ? 5 : 2 }]);
    expect(unclear(sessions, 'Your most balanced sits')).toBe(
      '6 of 14 sits scored 4 or 5 on both. Nothing clear sets them apart yet.'
    );
    expect(unclear(daily(10, () => [{ equanimity: 1, awareness: 1 }]), 'Your most balanced sits')).toMatch(/^No sit/);
    expect(unclear(daily(10, () => [{ equanimity: 5 }]), 'Your most balanced sits')).toMatch(/^Needs/);
  });

  it('finds the score that changes more from one sit to the next', () => {
    const swings = (equanimity, awareness) =>
      daily(20, (i) => [{ equanimity: i % 2 ? equanimity : 1, awareness: i % 2 ? awareness : 1 }]);
    expect(clear(swings(5, 1), 'Steadiness')).toMatchObject({
      title: 'Equanimity changes most from sit to sit',
      detail: 'It moves 4.0 points on average from one sit to the next, the other 0.0.',
    });
    expect(clear(swings(1, 4), 'Steadiness').title).toBe('Awareness changes most from sit to sit');
    expect(unclear(swings(4, 4), 'Steadiness')).not.toMatch(/^Needs/);
  });

  it('does not use the old scores', () => {
    const old = daily(30, (i) => [{ focus: i % 2 ? 5 : 1, body: 3, metta: 4 }, { hour: i % 2 ? 7 : 20 }]);
    expect(getPatterns(old, TODAY)).toEqual({ missing: 5, clear: [], unclear: [] });
  });

  it('does not change the sessions it reads', () => {
    const sessions = daily(30, (i) => [{ equanimity: 1 + (i % 5), awareness: 3 }]);
    const before = JSON.stringify(sessions);
    getPatterns(sessions, TODAY);
    expect(JSON.stringify(sessions)).toBe(before);
  });
});

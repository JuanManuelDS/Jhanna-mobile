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

  it('finds a big difference, and says which group is best and lowest', () => {
    const result = compareGroups([group('a', 2, 2, 3, 2), group('b', 5, 4, 5, 5)]);
    expect(result).toMatchObject({ clear: true, best: { name: 'b', average: 4.75 }, lowest: { name: 'a' } });
  });

  it('is not fooled by a small difference, however many sits show it', () => {
    const many = (score, n) => Array(n).fill(score);
    expect(
      compareGroups([group('a', ...many(4, 400), ...many(5, 200)), group('b', ...many(4, 600))]).clear
    ).toBe(false);
  });

  it('is not fooled by a few odd sits, or by a few equal ones', () => {
    expect(compareGroups([group('a', 5, 5, 1, 5), group('b', 1, 5, 2, 4)]).clear).toBe(false);
    expect(compareGroups([group('a', 4, 4, 4), group('b', 3, 3, 3)]).clear).toBe(false);
  });

  it('ignores groups with fewer than three sits', () => {
    expect(compareGroups([group('a', 5, 5, 5), group('b', 1, 1)])).toBeNull();
    expect(compareGroups([group('a', 5, 5, 5), group('b', 1, 1), group('c', 5, 5, 5)]).groups).toBe(2);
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
        { focus: score(), body: score(), metta: score() },
        { hour: random() < 0.6 ? 7 : 20, duration: lengths[Math.floor(random() * 3)] },
      ]);
      // Any of the nine statistics, for any of the three scores.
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
    const four = [...daily(4, () => [{ focus: 4 }]), sit(9), sit(10, {})];
    expect(getPatterns(four, TODAY).missing).toBe(1);
    const { missing, clear: found, unclear: rest } = getPatterns([...four, sit(11, { body: 1 })], TODAY);
    expect(missing).toBe(0);
    expect(found.length + rest.length).toBe(9);
  });

  it('puts the scores that share a pattern in one sentence', () => {
    const sessions = daily(16, (i) =>
      i % 2 ? [{ focus: 4, body: 3, metta: 5 }] : [{ focus: 2, body: 3, metta: 3 }, EVENING]
    );
    expect(clear(sessions, 'Time of day')).toEqual({
      name: 'Time of day',
      icon: 'weather-sunny',
      title: 'You’re more focused in the morning',
      detail: 'Focus 4.0 in the morning, 2.0 in the evening. Metta 5.0 and 3.0.',
    });
  });

  it('spells it out when two scores point in opposite directions', () => {
    const sessions = daily(16, (i) => (i % 2 ? [{ body: 5, metta: 2 }] : [{ body: 2, metta: 5 }, EVENING]));
    expect(clear(sessions, 'Time of day')).toMatchObject({
      title: 'You feel your body more in the morning',
      detail: 'Body 5.0 in the morning, 2.0 in the evening. Metta 5.0 in the evening, 2.0 in the morning.',
    });
  });

  it('says why a time of day is not shown', () => {
    expect(unclear(daily(12, () => [{ focus: 3 }]), 'Time of day')).toMatch(/^Needs/);
    expect(unclear(daily(12, (i) => [{ focus: 3 }, { hour: i % 2 ? 7 : 20 }]), 'Time of day')).toMatch(/about the same/);
  });

  it('compares lengths', () => {
    const lengths = [20, 27, 45];
    const sessions = (best) => daily(18, (i) => [{ focus: i % 3 === best ? 5 : 2 + Number(i % 3 === 1) }, { duration: lengths[i % 3] }]);
    expect(clear(sessions(2), 'Session length')).toMatchObject({
      title: 'You’re more focused in longer sits',
      detail: 'Focus 5.0 from 30 min on, 2.0 under 25 min.',
    });
    expect(clear(sessions(1), 'Session length').title).toBe('You’re more focused in sits of 25 to 29 min');
    expect(clear(sessions(0), 'Session length').title).toBe('You’re more focused in shorter sits');
  });

  it('compares sits after a sit the day before with sits after a break', () => {
    // Pairs of days with a day off between them.
    const days = Array.from({ length: 18 }, (_, i) => i).filter((i) => i % 3 !== 2);
    expect(clear(days.map((i) => sit(i, { focus: i % 3 ? 2 : 5 })), 'Regularity')).toMatchObject({
      title: 'You’re more focused when you sat the day before',
      detail: 'Focus 5.0 after sitting the day before, 2.0 after a day off.',
    });
    // An unscored sit the day before is practice too, so there are no days off here.
    const everyDay = Array.from({ length: 24 }, (_, i) => sit(i, i % 2 ? null : { focus: 3 }));
    expect(unclear(everyDay, 'Regularity')).toMatch(/^Needs/);
  });

  it('compares weekdays once most of them have enough sits', () => {
    // i % 7 === 4 is a Saturday, 2 a Monday.
    const make = (i) => [{ metta: { 4: 5, 2: 1 }[i % 7] ?? 3 }];
    expect(unclear(daily(16, make), 'Day of the week')).toMatch(/^Needs/);
    expect(clear(daily(42, make), 'Day of the week')).toMatchObject({
      title: 'Metta is easier on Saturdays',
      detail: 'Metta 5.0 on Saturdays, 1.0 on Mondays.',
    });
  });

  it('says whether scores rise or fall over the last weeks', () => {
    const sessions = daily(80, (i) => [{ focus: i < 24 ? 5 : 3, metta: i < 24 ? 2 : 4 }]);
    expect(clear(sessions, 'Trend')).toMatchObject({
      icon: 'trending-up',
      title: 'Your focus is rising',
      detail: 'Focus 5.0 in the last 4 weeks, 3.0 before. Metta 4.0 before, 2.0 in the last 4 weeks.',
    });
    expect(clear(daily(80, (i) => [{ body: i < 24 ? 1 : 4 }]), 'Trend')).toMatchObject({
      icon: 'trending-down',
      title: 'You feel your body less lately',
    });
    expect(unclear(daily(30, () => [{ focus: 4 }]), 'Trend')).toMatch(/steady/);
    expect(unclear(Array.from({ length: 6 }, (_, i) => sit(0, { focus: 4 }, { hour: 6 + i })), 'Trend')).toMatch(/^Needs/);
  });

  it('leaves out of the trend what is older than eight weeks', () => {
    const sessions = Array.from({ length: 20 }, (_, i) => sit(i < 10 ? i : i + 90, { focus: i < 10 ? 5 : 1 }));
    expect(clear(sessions, 'Trend')).toBeUndefined();
  });

  it('links metta to focus, and focus to body', () => {
    const sessions = daily(12, (i) => [i % 2 ? { focus: 4, body: 2, metta: 5 } : { focus: 2, body: 5, metta: 2 }]);
    expect(clear(sessions, 'Focus and metta')).toMatchObject({
      title: 'Metta is easier when you’re focused',
      detail: 'Metta 5.0 when focus is 4 or 5, 2.0 when it is lower.',
    });
    expect(clear(sessions, 'Body and focus')).toMatchObject({
      title: 'You’re more focused when you feel your body less',
      detail: 'Focus 2.0 when body is 4 or 5, 4.0 when it is lower.',
    });
  });

  it('says what sets the best sits apart', () => {
    const high = { focus: 4, body: 5, metta: 4 };
    const low = { focus: 4, body: 5, metta: 3 };
    expect(clear(daily(14, (i) => (i < 6 ? [high] : [low, EVENING])), 'Your best sits')).toMatchObject({
      title: 'Your best sits are mostly in the morning',
      detail: '6 of 14 sits scored 4 or 5 on everything, all of them in the morning.',
    });
    expect(
      clear(daily(14, (i) => (i < 6 ? [high, { duration: 45 }] : [low, { duration: 20 }])), 'Your best sits')
    ).toMatchObject({
      title: 'Your best sits are the longer ones',
      detail: '6 of 14 sits scored 4 or 5 on everything. They last 45 min on average, the others 20.',
    });
  });

  it('does not credit the morning for the best sits when every sit is in the morning', () => {
    const sessions = daily(14, (i) => [{ focus: 4, body: 4, metta: i < 6 ? 5 : 2 }]);
    expect(unclear(sessions, 'Your best sits')).toBe(
      '6 of 14 sits scored 4 or 5 on everything. Nothing else sets them apart yet.'
    );
    expect(unclear(daily(10, () => [{ focus: 1, body: 1, metta: 1 }]), 'Your best sits')).toMatch(/^No sit/);
    expect(unclear(daily(10, () => [{ focus: 5 }]), 'Your best sits')).toMatch(/^Needs/);
  });

  it('finds the score that changes most from one sit to the next', () => {
    const sessions = daily(12, (i) => [{ focus: 3, body: i % 2 ? 5 : 1, metta: i % 2 ? 4 : 3 }]);
    expect(clear(sessions, 'Steadiness')).toMatchObject({
      title: 'Body changes most from sit to sit',
      detail: 'By 4.0 points on average. Focus changes least, by 0.0.',
    });
  });

  it('reads scores from the short-lived 1 to 10 scale as 1 to 5', () => {
    const sessions = daily(16, (i) => [{ focus: i % 2 ? 9 : 4, outOf: 10 }, { hour: i % 2 ? 7 : 20 }]);
    expect(clear(sessions, 'Time of day').detail).toBe('Focus 5.0 in the morning, 2.0 in the evening.');
  });

  it('does not change the sessions it reads', () => {
    const sessions = daily(30, (i) => [{ focus: 1 + (i % 5), body: 3, metta: 4 }]);
    const before = JSON.stringify(sessions);
    getPatterns(sessions, TODAY);
    expect(JSON.stringify(sessions)).toBe(before);
  });
});

import {
  axisTicks,
  getMonthScores,
  getReview,
  groupByMonth,
  monthsOfScores,
  sessionStart,
  sessionStartDay,
} from '../src/utils/insights';
import { getStrings } from '../src/i18n';

// 2026-12-23 is a Wednesday, so its week began on Monday the 21st.
const TODAY = '2026-12-23';

// A session that started at `hour` on `date`.
function session(date, duration, hour = 7) {
  const start = new Date(`${date}T00:00:00`);
  start.setHours(hour);
  return { date, duration, timestamp: start.getTime() + duration * 60000 };
}

const titles = (review) => review.insights.map((i) => i.title);

describe('formatMins', () => {
  it('formats minutes and hours', () => {
    const formatMins = getStrings().format.mins;
    expect(formatMins(0)).toBe('0 min');
    expect(formatMins(45)).toBe('45 min');
    expect(formatMins(120)).toBe('2h');
    expect(formatMins(75)).toBe('1h 15m');
  });
});

it('sessionStart takes the duration off the saved end time', () => {
  expect(sessionStart(session(TODAY, 45, 6)).getHours()).toBe(6);
});

describe('week', () => {
  const sessions = [
    session('2026-12-15', 60),
    session('2026-12-16', 50),
    session('2026-12-17', 75),
    session('2026-12-21', 60),
    session('2026-12-21', 25, 21),
    session('2026-12-22', 50),
    session('2026-12-23', 45),
  ];
  const review = getReview('week', sessions, TODAY);

  it('compares with the same days of last week', () => {
    expect(review.total).toBe(180);
    expect(review.summary).toBe('1h 10m more than by Wednesday last week');
  });

  it('charts Monday to Sunday with last week beside it', () => {
    expect(review.chart.days.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(review.chart.days.map((d) => d.mins)).toEqual([85, 50, 45, 0, 0, 0, 0]);
    expect(review.chart.days.map((d) => d.previousMins)).toEqual([0, 60, 50, 75, 0, 0, 0]);
  });

  it('counts days practised out of the days so far', () => {
    expect(review.stats.map((s) => s.value)).toEqual(['3 of 3', '45 min', '60 min']);
  });

  it('writes the fullest day and time of day', () => {
    expect(review.insights).toEqual([
      expect.objectContaining({
        title: 'Monday was your fullest day',
        detail: '85 min across 2 sessions.',
      }),
      expect.objectContaining({
        title: '3 of 4 sessions started in the morning',
        detail: 'Last week it was 3 of 3.',
      }),
    ]);
  });

  it('compares with the usual pace once there are two full weeks', () => {
    const steady = ['2026-12-07', '2026-12-14', '2026-12-21'].map((d) => session(d, 60));
    expect(getReview('week', steady, TODAY).insights[0]).toMatchObject({
      title: 'Right on your usual pace',
      detail: 'You usually reach 1h by Tuesday.',
    });
    expect(titles(getReview('week', [...steady, session(TODAY, 30)], TODAY))).toContain(
      'Ahead of your usual pace'
    );
    expect(titles(getReview('week', [...steady.slice(0, 2), session(TODAY, 20)], TODAY))).toContain(
      'A quieter week than usual'
    );
  });

  it('treats Sunday as the last day of the week', () => {
    const sunday = getReview('week', [...sessions, session('2026-12-27', 10)], '2026-12-27');
    expect(sunday.total).toBe(190);
    expect(sunday.summary).toBe('5 min more than last week');
  });

  it('leaves today out until it has a session', () => {
    // 30 minutes every day, except today.
    const daily = [];
    for (let d = 1; d <= 22; d++) daily.push(session(`2026-12-${String(d).padStart(2, '0')}`, 30));
    const before = getReview('week', daily, TODAY);
    expect(before.summary).toBe('The same as by Tuesday last week');
    expect(before.stats[0].value).toBe('2 of 2');
    expect(before.insights[0].title).toBe('Right on your usual pace');

    const after = getReview('week', [...daily, session(TODAY, 30)], TODAY);
    expect(after.summary).toBe('The same as by Wednesday last week');
    expect(after.stats[0].value).toBe('3 of 3');
  });

  it('has nothing to compare on a Monday before the first session', () => {
    const review = getReview('week', [session('2026-12-20', 30)], '2026-12-21');
    expect(review.summary).toBe('No sessions yet this week');
    expect(review.stats[0].value).toBe('0 of 1');
    expect(review.insights).toEqual([]);
  });

  it('says when sessions began after midnight', () => {
    const review = getReview('week', [session('2026-12-21', 20, 1), session('2026-12-22', 25, 2)], TODAY);
    expect(titles(review)).toContain('2 of 2 sessions started after midnight');
  });
});

describe('month', () => {
  it('compares with the same day of last month and draws running totals', () => {
    const review = getReview(
      'month',
      [session('2026-11-10', 30), session('2026-11-28', 90), session('2026-12-01', 40), session('2026-12-20', 50)],
      TODAY
    );
    expect(review.total).toBe(90);
    expect(review.summary).toBe('1h more than by this point in November');
    expect(review.chart.length).toBe(31);
    expect(review.chart.current).toHaveLength(22);
    expect(review.chart.current[0]).toBe(40);
    expect(review.chart.current[21]).toBe(90);
    expect(review.chart.previous).toHaveLength(30);
    expect(review.chart.previous[29]).toBe(120);
  });

  it('leaves today out until it has a session', () => {
    const sessions = [session('2026-11-22', 30), session('2026-11-23', 30), session('2026-12-22', 30)];
    const before = getReview('month', sessions, TODAY);
    expect(before.summary).toBe('The same as by this point in November');
    expect(before.stats[0].value).toBe('1 of 22');

    const after = getReview('month', [...sessions, session(TODAY, 30)], TODAY);
    expect(after.summary).toBe('The same as by this point in November');
    expect(after.stats[0].value).toBe('2 of 23');
  });

  it('works on the first of the month before a session', () => {
    const review = getReview('month', [session('2026-11-30', 30)], '2026-12-01');
    expect(review.summary).toBe('No sessions yet in December');
    expect(review.chart.current).toEqual([0]);
  });

  it('compares with a whole shorter month once today is past its end', () => {
    const review = getReview(
      'month',
      [session('2026-02-28', 30), session('2026-03-30', 30)],
      '2026-03-30'
    );
    expect(review.summary).toBe('The same as in February');
  });

  it('compares January with December of the year before', () => {
    const review = getReview(
      'month',
      [session('2026-12-05', 20), session('2027-01-04', 30)],
      '2027-01-10'
    );
    expect(review.summary).toBe('10 min more than by this point in December');
  });

  it('writes time of day, session length and fullest weekday', () => {
    const november = ['2026-11-03', '2026-11-10', '2026-11-17'].map((d) => session(d, 30));
    const december = ['2026-12-03', '2026-12-10', '2026-12-17'].map((d) => session(d, 60));
    const review = getReview('month', [...november, ...december, session('2026-12-08', 20, 21)], TODAY);
    expect(review.insights.map((i) => [i.title, i.detail])).toEqual([
      ['Mornings are your anchor', '3 of 4 sessions started in the morning.'],
      ['Your sessions are getting longer', '50 min on average, up from 30 in November.'],
      ['Thursday is your fullest day', '60 min on a typical Thursday.'],
    ]);
  });

  it('names no weekday early in the month', () => {
    const review = getReview('month', [session('2026-12-03', 60)], '2026-12-04');
    expect(review.insights).toEqual([]);
  });

  it('names no weekday from a single session', () => {
    expect(getReview('month', [session(TODAY, 45)], TODAY).insights).toEqual([]);
  });
});

describe('year', () => {
  it('finds the fullest month, the longest streak and the longest session', () => {
    const review = getReview(
      'year',
      [
        session('2026-01-10', 20),
        session('2026-10-11', 90),
        session('2026-10-12', 30),
        session('2026-10-13', 30),
        session('2026-12-20', 45),
      ],
      TODAY
    );
    expect(review.summary).toBe('October was your fullest month, 2h 30m');
    expect(review.chart.fullest).toBe(9);
    expect(review.stats.map((s) => s.value)).toEqual(['5', '43 min', '3 days']);
    expect(review.insights.map((i) => [i.title, i.detail])).toEqual([
      ['Mornings are your anchor', '5 of 5 sessions started in the morning.'],
      ['3 days in a row', 'Longest streak, Oct 11 to Oct 13.'],
      ['Longest session: 90 min', 'Sunday, Oct 11.'],
    ]);
  });

  it('compares with the same date last year and keeps the fullest month', () => {
    const lastYear = [session('2025-06-01', 60), session('2025-12-23', 40), session('2025-12-30', 500)];
    const thisYear = [session('2026-03-01', 30), session('2026-10-01', 90)];
    const before = getReview('year', [...lastYear, ...thisYear], TODAY);
    expect(before.summary).toBe('1h more than by this point in 2025');
    expect(before.note).toBe('October was your fullest month, 1h 30m');

    const after = getReview('year', [...lastYear, ...thisYear, session(TODAY, 30)], TODAY);
    expect(after.total).toBe(150);
    expect(after.summary).toBe('50 min more than by this point in 2025');
  });

  it('compares with nothing when last year only began later on', () => {
    const review = getReview('year', [session('2025-11-01', 60), session('2026-03-01', 30)], '2026-03-02');
    expect(review.summary).toBe('1 month of practice');
    expect(review.note).toBeNull();
  });

  it('compares recent session length with the start of the year', () => {
    const sessions = [
      ...['2026-01-05', '2026-02-05', '2026-03-05'].map((d) => session(d, 20)),
      ...['2026-10-05', '2026-11-05', '2026-12-05'].map((d) => session(d, 45)),
    ];
    expect(getReview('year', sessions, TODAY).insights[0]).toMatchObject({
      title: 'Your sessions are getting longer',
      detail: '45 min on average since October, 20 from January to March.',
    });
  });

  it('counts a streak that began the year before in full', () => {
    const sessions = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map((d) => session(d, 20));
    const review = getReview('year', sessions, '2027-01-02');
    expect(review.total).toBe(40);
    expect(review.stats[2].value).toBe('4 days');
  });
});

describe('with little or no history', () => {
  it.each(['week', 'month', 'year'])('%s has a plain summary and no insights when empty', (period) => {
    const review = getReview(period, [], TODAY);
    expect(review.total).toBe(0);
    expect(review.summary).toMatch(/^No sessions yet/);
    expect(review.insights).toEqual([]);
  });

  it('says it is the first week or month instead of comparing with nothing', () => {
    const sessions = [session(TODAY, 20)];
    expect(getReview('week', sessions, TODAY).summary).toBe('Your first week of practice');
    expect(getReview('month', sessions, TODAY).summary).toBe('Your first month of practice');
    expect(getReview('year', sessions, TODAY).summary).toBe('1 month of practice');
  });

  it('names no fullest day when days are tied', () => {
    const review = getReview('week', [session('2026-12-21', 30), session('2026-12-22', 30)], TODAY);
    expect(titles(review).join()).not.toMatch(/fullest/);
  });
});

it('gives a session that crosses midnight the day it began', () => {
  const start = new Date('2026-12-22T23:30:00');
  const late = { date: TODAY, duration: 45, timestamp: start.getTime() + 45 * 60000 };
  expect(sessionStartDay(late)).toBe('2026-12-22');
  expect(getReview('week', [late], TODAY).chart.days[2].mins).toBe(45);
});

it('groupByMonth lists newest first with a total per month', () => {
  const groups = groupByMonth([
    session('2026-11-30', 20),
    session('2026-12-02', 30),
    session('2026-12-01', 10),
  ]);
  expect(groups.map((g) => [g.title, g.mins, g.data.map((s) => s.date)])).toEqual([
    ['December 2026', 40, ['2026-12-02', '2026-12-01']],
    ['November 2026', 20, ['2026-11-30']],
  ]);
});

describe('axisTicks', () => {
  it('uses minutes for short totals and hours for long ones', () => {
    expect(axisTicks(85).map((t) => t.label)).toEqual(['0', '30', '60', '90']);
    expect(axisTicks(1355).map((t) => t.label)).toEqual(['0h', '10h', '20h', '30h']);
  });

  it('can stay in minutes past two hours', () => {
    expect(axisTicks(135, { alwaysMinutes: true }).map((t) => t.label)).toEqual(['0', '60', '120', '180']);
  });

  it('still returns an axis with no data and covers very large totals', () => {
    expect(axisTicks(0).map((t) => t.mins)).toEqual([0, 5]);
    const ticks = axisTicks(50000);
    expect(ticks[ticks.length - 1].mins).toBeGreaterThanOrEqual(50000);
  });
});

describe('getMonthScores', () => {
  const rated = (date, ratings, hour) => ({ ...session(date, 30, hour), ratings, ratedAt: 1 });
  const byId = ({ questions }, id) => questions.find((q) => q.id === id);

  it('averages each question over the sessions that answered it', () => {
    const scores = getMonthScores(
      [rated('2026-12-01', { equanimity: 4 }), rated('2026-12-02', { equanimity: 3 }), session('2026-12-03', 30)],
      TODAY
    );
    expect(scores.month).toBe('December');
    expect(byId(scores, 'equanimity')).toMatchObject({ average: '3.5', detail: '2 sessions' });
    expect(byId(scores, 'awareness')).toMatchObject({ average: '–', detail: 'No scores yet' });
  });

  it('shows the old questions only in the months that have them', () => {
    const sessions = [
      rated('2026-11-10', { focus: 4, metta: 2 }),
      rated('2026-12-01', { focus: 3 }),
      rated('2026-12-30', { equanimity: 4 }),
    ];
    const ids = (today, back) => getMonthScores(sessions, today, back).questions.map((q) => q.id);
    expect(ids('2027-01-05', 0)).toEqual(['equanimity', 'awareness']);
    expect(ids('2027-01-05', 1)).toEqual(['equanimity', 'awareness', 'focus']);
    expect(ids('2027-01-05', 2)).toEqual(['focus', 'metta']);
    expect(ids('2026-12-31', 0)).toEqual(['equanimity', 'awareness', 'focus']);
    expect(ids('2027-01-05', 4)).toEqual(['equanimity', 'awareness']); // a month without any
  });

  it('halves the old scores given on the short-lived 1 to 10 scale, and leaves the rest alone', () => {
    // Scored again later with the new questions: those were never out of 10.
    const outOfTen = rated('2026-12-01', { focus: 7, body: 1, metta: 10, outOf: 10, equanimity: 4 });
    const scores = getMonthScores([outOfTen, rated('2026-12-02', { focus: 5 })], TODAY);
    expect(scores.days[0].scores).toEqual({ focus: 4, body: 1, metta: 5, equanimity: 4, awareness: null });
    expect(scores.days[1].scores.focus).toBe(5);
    expect(byId(scores, 'focus').average).toBe('4.5');
  });

  it('compares with the month before, also across a new year', () => {
    const sessions = [
      rated('2026-10-31', { equanimity: 1 }),
      rated('2026-11-01', { equanimity: 2 }),
      rated('2026-11-30', { equanimity: 3 }),
      rated('2026-12-31', { equanimity: 5 }),
    ];
    expect(byId(getMonthScores(sessions, '2026-12-31'), 'equanimity')).toMatchObject({ average: '5.0', detail: '2.5 in Nov' });
    expect(byId(getMonthScores(sessions, '2027-01-01'), 'equanimity')).toMatchObject({ average: '–', detail: '5.0 in Dec' });
  });

  it('tells scored, unscored and missed days apart', () => {
    const { days } = getMonthScores(
      [rated('2026-12-01', { equanimity: 4 }), session('2026-12-02', 30), rated('2026-12-04', {})],
      TODAY
    );
    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ day: 1, practised: true, scores: { equanimity: 4, awareness: null } });
    expect(days[1]).toMatchObject({ practised: true, scores: { equanimity: null } });
    expect(days[2]).toMatchObject({ practised: false, scores: { equanimity: null } });
    expect(days[3]).toMatchObject({ practised: true, scores: { equanimity: null } });
  });

  it('averages several sessions on one day, ignoring the unscored ones', () => {
    const { days } = getMonthScores(
      [rated('2026-12-05', { focus: 2 }, 7), rated('2026-12-05', { focus: 5 }, 20), session('2026-12-05', 10, 22)],
      TODAY
    );
    expect(days[4].scores.focus).toBe(4);
  });

  it.each([
    ['2026-12-23', 1, 31], // starts on a Tuesday
    ['2027-02-10', 0, 28], // Monday
    ['2028-02-10', 1, 29], // leap year
    ['2026-11-10', 6, 30], // Sunday
  ])('lays out the month of %s from Monday', (today, offset, length) => {
    const scores = getMonthScores([], today);
    expect(scores.offset).toBe(offset);
    expect(scores.days).toHaveLength(length);
  });

  it('shows an earlier month in full, with the year when it is another one', () => {
    const sessions = [
      rated('2026-11-30', { focus: 2 }),
      rated('2026-12-01', { focus: 3 }),
      rated('2026-12-31', { focus: 5 }),
      rated('2027-01-01', { focus: 1 }),
    ];
    const december = getMonthScores(sessions, '2027-01-31', 1);
    expect(december).toMatchObject({ month: 'December', title: 'December 2026', offset: 1 });
    expect(december.days).toHaveLength(31);
    expect(december.days[30].scores.focus).toBe(5);
    expect(byId(december, 'focus')).toMatchObject({ average: '4.0', detail: '2.0 in Nov' });
    expect(getMonthScores(sessions, '2027-03-31', 1)).toMatchObject({ title: 'February', offset: 0 });
  });

  it('goes back to the month of the first rating, not of the first session', () => {
    expect(monthsOfScores([], TODAY)).toBe(0);
    expect(monthsOfScores([session('2025-01-05', 30), rated('2025-02-01', {})], TODAY)).toBe(0);
    expect(monthsOfScores([session('2025-01-05', 30), rated('2026-12-01', { body: 2 })], TODAY)).toBe(0);
    const sessions = [rated('2026-12-05', { focus: 2 }), rated('2026-11-30', { metta: 5 })];
    expect(monthsOfScores(sessions, '2026-12-31')).toBe(1);
    expect(monthsOfScores(sessions, '2028-01-01')).toBe(14);
  });

  it('does not change the sessions it reads', () => {
    const sessions = [rated('2026-12-01', { focus: 4 }), session('2026-12-02', 30)];
    const before = JSON.stringify(sessions);
    getMonthScores(sessions, TODAY);
    expect(JSON.stringify(sessions)).toBe(before);
  });
});

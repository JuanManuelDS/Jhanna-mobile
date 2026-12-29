// Turns saved sessions into what the statistics screen shows: a total for the
// week, month or year, a comparison, chart data, and short written insights.
//
// Sessions store the time they ended, so the start is worked out from the
// duration (time spent paused is not known).

import { getStrings } from '../i18n';
import { ALL_RATING_IDS, RATING_IDS, getScore } from './ratings';

const PACE_WEEKS = 8;
const PACE_MARGIN = 0.1;
const MIN_WEEKS_FOR_PACE = 2;
const MIN_SESSIONS_FOR_TREND = 3;
const MIN_MONTH_DAYS_FOR_WEEKDAY = 14;
const MIN_PRACTISED_FOR_WEEKDAY = 4;
const LENGTH_MARGIN_MINS = 2;

export const DAY_PART_ICONS = {
  morning: 'weather-sunny',
  afternoon: 'weather-partly-cloudy',
  evening: 'weather-sunset',
  night: 'weather-night',
};

export function formatDay(iso) {
  return getStrings().format.day(parseISO(iso));
}

export function sessionStart(session) {
  return new Date(session.timestamp - session.duration * 60000);
}

// The day a session began. It can be the day before `session.date`, the day it
// was saved, which is the one that counts for totals and streaks.
export function sessionStartDay(session) {
  return toISO(sessionStart(session));
}

// --- Dates ---

export function parseISO(iso) {
  return new Date(iso + 'T00:00:00');
}

export function toISO(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(iso, days) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

// For a list that starts on Sunday, as Date.getDay() does.
export const mondayFirst = (days) => [...days.slice(1), days[0]];

export function mondayOf(iso) {
  return addDays(iso, -((parseISO(iso).getDay() + 6) % 7));
}

// --- Sums ---

const totalOf = (sessions) => sessions.reduce((sum, s) => sum + s.duration, 0);
export const averageOf = (sessions) =>
  sessions.length ? Math.round(totalOf(sessions) / sessions.length) : 0;
const between = (sessions, from, to) => sessions.filter((s) => s.date >= from && s.date <= to);
const daysPractised = (sessions) => new Set(sessions.map((s) => s.date)).size;
const longestOf = (sessions) =>
  sessions.reduce((best, s) => (!best || s.duration > best.duration ? s : best), null);

function minsByDate(sessions) {
  const byDate = {};
  for (const s of sessions) byDate[s.date] = (byDate[s.date] || 0) + s.duration;
  return byDate;
}

// The last day to count in comparisons. Today only counts once it has a
// session, so opening the screen before practising doesn't look like a drop.
function lastCountedDay(sessions, todayISO) {
  return sessions.some((s) => s.date === todayISO) ? todayISO : addDays(todayISO, -1);
}

// The single largest entry, or null when nothing stands out.
function clearWinner(entries) {
  const sorted = [...entries].sort((a, b) => b.mins - a.mins);
  if (!sorted.length || sorted[0].mins === 0) return null;
  return sorted.length > 1 && sorted[1].mins === sorted[0].mins ? null : sorted[0];
}

function difference(current, previous, reference) {
  const { format, review } = getStrings();
  const diff = current - previous;
  if (diff === 0) return review.same(reference);
  return (diff > 0 ? review.more : review.less)(format.mins(Math.abs(diff)), reference);
}

function baseStats(sessions, countedDays) {
  const t = getStrings().review;
  return [
    {
      value: t.daysPractised(daysPractised(sessions), Math.max(countedDays, 1)),
      label: t.daysPractisedLabel,
    },
    { value: `${averageOf(sessions)} min`, label: t.averageLabel },
    { value: `${longestOf(sessions)?.duration ?? 0} min`, label: t.longestLabel },
  ];
}

// --- Insights. Each returns null when there is not enough to say. ---

export function dayPartOf(session) {
  const h = sessionStart(session).getHours();
  if (h < 4) return 'night';
  if (h < 12) return 'morning';
  return h < 17 ? 'afternoon' : 'evening';
}

function mainDayPart(sessions) {
  for (const part of Object.keys(DAY_PART_ICONS)) {
    const count = sessions.filter((s) => dayPartOf(s) === part).length;
    if (count > sessions.length / 2) return { part, count };
  }
  return null;
}

function anchorInsight(sessions) {
  if (sessions.length < MIN_SESSIONS_FOR_TREND) return null;
  const main = mainDayPart(sessions);
  if (!main) return null;
  const t = getStrings();
  const { anchor, when } = t.dayParts[main.part];
  return {
    icon: DAY_PART_ICONS[main.part],
    title: anchor,
    detail: `${t.insights.started(main.count, sessions.length, when)}.`,
  };
}

function lengthInsight(current, previous, describe) {
  if (Math.min(current.length, previous.length) < MIN_SESSIONS_FOR_TREND) return null;
  const t = getStrings().insights;
  const now = averageOf(current);
  const before = averageOf(previous);
  const diff = now - before;
  if (Math.abs(diff) < LENGTH_MARGIN_MINS) {
    return { icon: 'equal', title: t.steady, detail: describe(now, before) };
  }
  return diff > 0
    ? { icon: 'trending-up', title: t.longer, detail: describe(now, before) }
    : { icon: 'trending-down', title: t.shorter, detail: describe(now, before) };
}

function paceInsight(sessions, monday, daysIn, weekday) {
  if (!sessions.length) return null;
  const firstDate = sessions.reduce((min, s) => (s.date < min ? s.date : min), sessions[0].date);
  const totals = [];
  for (let i = 1; i <= PACE_WEEKS; i++) {
    const from = addDays(monday, -7 * i);
    if (from < firstDate) break;
    totals.push(totalOf(between(sessions, from, addDays(from, daysIn - 1))));
  }
  if (totals.length < MIN_WEEKS_FOR_PACE) return null;
  const usual = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  if (usual === 0) return null;
  const now = totalOf(between(sessions, monday, addDays(monday, daysIn - 1)));
  const { format, insights: t } = getStrings();
  const detail = t.usualPace(format.mins(usual), weekday);
  if (now > usual * (1 + PACE_MARGIN)) {
    return { icon: 'trending-up', title: t.ahead, detail };
  }
  if (now < usual * (1 - PACE_MARGIN)) {
    return { icon: 'trending-down', title: t.behind, detail };
  }
  return { icon: 'equal', title: t.onPace, detail };
}

// Longest run of consecutive days that touches from..to. A run that began
// before `from` counts in full.
function longestRun(sessions, from, to) {
  const dates = [...new Set(sessions.map((s) => s.date))].filter((d) => d <= to).sort();
  let best = null;
  let run = null;
  for (const date of dates) {
    run =
      run && addDays(run.end, 1) === date
        ? { start: run.start, end: date, days: run.days + 1 }
        : { start: date, end: date, days: 1 };
    if (date >= from && (!best || run.days > best.days)) best = run;
  }
  return best;
}

// --- Periods ---

function weekReview(sessions, todayISO) {
  const t = getStrings();
  const monday = mondayOf(todayISO);
  const lastMonday = addDays(monday, -7);
  // Before Monday's session nothing counts yet: this is Sunday and 0 days in.
  const countedDay = lastCountedDay(sessions, todayISO);
  const daysIn = countedDay < monday ? 0 : ((parseISO(countedDay).getDay() + 6) % 7) + 1;
  const weekday = parseISO(countedDay).getDay();
  const current = between(sessions, monday, todayISO);
  const lastWeek = between(sessions, lastMonday, addDays(monday, -1));
  const lastWeekSoFar = between(sessions, lastMonday, addDays(countedDay, -7));
  const byDate = minsByDate(sessions);

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return {
      date,
      label: t.format.weekdaysShort[(i + 1) % 7],
      mins: date <= todayISO ? byDate[date] || 0 : 0,
      previousMins: byDate[addDays(lastMonday, i)] || 0,
      isToday: date === todayISO,
    };
  });

  const insights = [];
  if (current.length) insights.push(paceInsight(sessions, monday, daysIn, weekday));
  const fullest = daysPractised(current) > 1 ? clearWinner(days) : null;
  if (fullest) {
    const count = current.filter((s) => s.date === fullest.date).length;
    insights.push({
      icon: 'calendar-blank-outline',
      title: fullest.isToday
        ? t.insights.todayFullest
        : t.insights.wasFullest(parseISO(fullest.date).getDay()),
      detail: t.insights.minsAcross(fullest.mins, count),
    });
  }
  const main = current.length > 1 ? mainDayPart(current) : null;
  if (main) {
    const before = lastWeek.filter((s) => dayPartOf(s) === main.part).length;
    insights.push({
      icon: DAY_PART_ICONS[main.part],
      title: t.insights.started(main.count, current.length, t.dayParts[main.part].when),
      detail: lastWeek.length
        ? t.insights.lastWeekWas(before, lastWeek.length)
        : t.insights.lastWeekEmpty,
    });
  }

  return {
    heading: t.review.week,
    total: totalOf(current),
    emptyText: t.review.emptyWeek,
    comparison: difference(
      totalOf(current),
      totalOf(lastWeekSoFar),
      daysIn === 7 ? t.review.lastWeek : t.review.lastWeekUntil(weekday)
    ),
    hasEarlier: sessions.some((s) => s.date < monday),
    firstText: t.review.firstWeek,
    chart: { type: 'week', days, hasPrevious: lastWeek.length > 0 },
    stats: baseStats(current, daysIn),
    insights,
  };
}

function monthReview(sessions, todayISO) {
  const t = getStrings();
  const today = parseISO(todayISO);
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const firstDay = toISO(new Date(year, month, 1));
  const prevFirst = new Date(year, month - 1, 1);
  const prevLength = daysInMonth(prevFirst.getFullYear(), prevFirst.getMonth());
  const prevStart = toISO(prevFirst);
  const prevMonth = prevFirst.getMonth();
  const current = between(sessions, firstDay, todayISO);
  const previous = between(sessions, prevStart, addDays(prevStart, prevLength - 1));
  const countedDays = lastCountedDay(sessions, todayISO) === todayISO ? day : day - 1;
  const previousSoFar = between(previous, prevStart, addDays(prevStart, Math.min(countedDays, prevLength) - 1));
  const byDate = minsByDate(sessions);

  const runningTotal = (start, length) => {
    let sum = 0;
    return Array.from({ length }, (_, i) => (sum += byDate[addDays(start, i)] || 0));
  };

  const insights = [
    anchorInsight(current),
    lengthInsight(current, previous, (now, before) =>
      t.insights.lengthByMonth(now, before, prevMonth)
    ),
  ];
  if (
    day >= MIN_MONTH_DAYS_FOR_WEEKDAY &&
    daysPractised(current) >= MIN_PRACTISED_FOR_WEEKDAY
  ) {
    const totals = Array.from({ length: 7 }, (_, weekday) => ({ weekday, sum: 0, count: 0 }));
    for (let i = 0; i < countedDays; i++) {
      const date = addDays(firstDay, i);
      const entry = totals[parseISO(date).getDay()];
      entry.sum += byDate[date] || 0;
      entry.count += 1;
    }
    const fullest = clearWinner(
      totals.map(({ weekday, sum, count }) => ({ weekday, mins: Math.round(sum / count) }))
    );
    if (fullest) {
      insights.push({
        icon: 'calendar-blank-outline',
        title: t.insights.isFullest(fullest.weekday),
        detail: t.insights.typicalDay(fullest.mins, fullest.weekday),
      });
    }
  }

  return {
    heading: t.review.month(month),
    total: totalOf(current),
    emptyText: t.review.emptyMonth(month),
    comparison: difference(
      totalOf(current),
      totalOf(previousSoFar),
      countedDays >= prevLength ? t.review.inMonth(prevMonth) : t.review.monthUntilNow(prevMonth)
    ),
    hasEarlier: sessions.some((s) => s.date < firstDay),
    firstText: t.review.firstMonth,
    chart: {
      type: 'month',
      name: t.format.month(month),
      previousName: t.format.month(prevMonth),
      length: Math.max(daysInMonth(year, month), prevLength),
      current: runningTotal(firstDay, Math.max(countedDays, 1)),
      previous: previous.length ? runningTotal(prevStart, prevLength) : [],
    },
    stats: baseStats(current, countedDays),
    insights,
  };
}

function yearReview(sessions, todayISO) {
  const t = getStrings();
  const year = parseISO(todayISO).getFullYear();
  const currentMonth = parseISO(todayISO).getMonth();
  const firstDay = `${year}-01-01`;
  const current = between(sessions, firstDay, todayISO);
  const inMonths = (from, to) =>
    current.filter((s) => {
      const m = parseISO(s.date).getMonth();
      return m >= from && m <= to;
    });

  const months = Array.from({ length: 12 }, (_, i) => ({
    name: t.format.month(i),
    label: t.format.month(i)[0],
    mins: totalOf(inMonths(i, i)),
    isCurrent: i === currentMonth,
  }));
  const practised = months.filter((m) => m.mins > 0);
  const fullest = clearWinner(months);
  const run = longestRun(sessions, firstDay, todayISO);
  const longest = longestOf(current);

  // Compare the latest three months with the first three, when they are apart.
  const firstMonth = months.findIndex((m) => m.mins > 0);
  const recentFrom = currentMonth - 2;
  const trend =
    firstMonth >= 0 && recentFrom > firstMonth + 2
      ? lengthInsight(
          inMonths(recentFrom, currentMonth),
          inMonths(firstMonth, firstMonth + 2),
          (now, before) =>
            t.insights.lengthByYear(now, before, recentFrom, firstMonth, firstMonth + 2)
        )
      : null;

  const insights = [trend || anchorInsight(current)];
  if (run && run.days > 1) {
    insights.push({
      icon: 'trophy-outline',
      title: t.insights.daysInARow(run.days),
      detail: t.insights.longestStreak(formatDay(run.start), formatDay(run.end)),
    });
  }
  if (current.length > 1) {
    insights.push({
      icon: 'clock-outline',
      title: t.insights.longestSession(longest.duration),
      detail: t.insights.longestSessionDay(
        sessionStart(longest).getDay(),
        formatDay(sessionStartDay(longest))
      ),
    });
  }

  let highlight = t.review.monthsOfPractice(practised.length);
  if (practised.length > 1 && fullest) {
    highlight = t.review.fullestMonth(
      months.indexOf(fullest),
      fullest.isCurrent,
      t.format.mins(fullest.mins)
    );
  }

  const countedDay = lastCountedDay(sessions, todayISO);
  const lastYearSoFar = between(sessions, `${year - 1}-01-01`, `${year - 1}${countedDay.slice(4)}`);
  const comparison = lastYearSoFar.length
    ? difference(totalOf(current), totalOf(lastYearSoFar), t.review.yearUntilNow(year - 1))
    : null;

  return {
    heading: t.review.year(year),
    total: totalOf(current),
    emptyText: t.review.emptyYear(year),
    comparison: comparison ?? highlight,
    note: comparison && current.length ? highlight : null,
    hasEarlier: true,
    chart: { type: 'year', year, months, fullest: fullest ? months.indexOf(fullest) : -1 },
    stats: [
      { value: String(daysPractised(current)), label: t.review.daysPractisedLabel },
      { value: `${averageOf(current)} min`, label: t.review.averageLabel },
      { value: t.format.days(run?.days ?? 0), label: t.review.streakLabel },
    ],
    insights,
  };
}

const REVIEWS = { week: weekReview, month: monthReview, year: yearReview };

export function getReview(period, sessions, todayISO) {
  const { emptyText, firstText, hasEarlier, comparison, insights, ...review } =
    REVIEWS[period](sessions, todayISO);
  let summary = comparison;
  if (review.total === 0) summary = emptyText;
  else if (!hasEarlier) summary = firstText;
  return { ...review, summary, insights: insights.filter(Boolean) };
}

// The average answer to one rating question, or null when nobody answered it.
function averageScore(sessions, id) {
  const scores = sessions.map((s) => getScore(s, id)).filter(Boolean);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

// One month's ratings: an average per question, and a score for every day.
// `monthsBack` is 0 for the current month, 1 for the one before, and so on.
// Several sessions on one day are averaged. A day's score is null when it had
// no session, or none that answered the question; `practised` tells them apart.
export function getMonthScores(sessions, todayISO, monthsBack = 0) {
  const t = getStrings();
  const today = parseISO(todayISO);
  const first = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1);
  const year = first.getFullYear();
  const month = first.getMonth();
  const firstDay = toISO(new Date(year, month, 1));
  const prevFirst = new Date(year, month - 1, 1);
  const lastDay = addDays(firstDay, daysInMonth(year, month) - 1);
  const current = between(sessions, firstDay, monthsBack ? lastDay : todayISO);
  const previous = between(sessions, toISO(prevFirst), addDays(firstDay, -1));

  // The old questions only show in the months that have them. The current ones show
  // together, except in a month that only has the old ones.
  const answered = ALL_RATING_IDS.filter((id) => averageScore(current, id) !== null);
  const onlyOld = answered.length > 0 && !answered.some((id) => RATING_IDS.includes(id));
  const always = monthsBack && onlyOld ? [] : RATING_IDS;
  const ids = ALL_RATING_IDS.filter((id) => answered.includes(id) || always.includes(id));

  const questions = ids.map((id) => {
    const { name, low, high } = t.ratings[id];
    const average = averageScore(current, id);
    const before = averageScore(previous, id);
    const count = current.filter((s) => getScore(s, id)).length;
    let detail = count ? t.review.sessions(count) : t.review.noScores;
    if (before !== null) {
      detail = t.review.scoreInMonth(t.format.score(before), prevFirst.getMonth());
    }
    return { id, name, low, high, average: average === null ? '–' : t.format.score(average), detail };
  });

  const days = Array.from({ length: daysInMonth(year, month) }, (_, i) => {
    const date = addDays(firstDay, i);
    const onDay = current.filter((s) => s.date === date);
    const scores = {};
    for (const id of ids) {
      const score = averageScore(onDay, id);
      scores[id] = score === null ? null : Math.round(score);
    }
    return { date, day: i + 1, practised: onDay.length > 0, scores };
  });

  return {
    month: t.format.month(month),
    title: year === today.getFullYear() ? t.format.month(month) : t.format.monthYear(month, year),
    // Empty cells before the 1st, in weeks that start on Monday.
    offset: (parseISO(firstDay).getDay() + 6) % 7,
    questions,
    days,
  };
}

// How many months back the first rated session is, or 0 when there is none.
export function monthsOfScores(sessions, todayISO) {
  const rated = sessions.filter((s) => ALL_RATING_IDS.some((id) => getScore(s, id)));
  if (!rated.length) return 0;
  const first = parseISO(rated.reduce((min, s) => (s.date < min ? s.date : min), rated[0].date));
  const today = parseISO(todayISO);
  const months =
    (today.getFullYear() - first.getFullYear()) * 12 + today.getMonth() - first.getMonth();
  return Math.max(months, 0);
}

// Newest first, grouped by month, for the full history.
export function groupByMonth(sessions) {
  const groups = [];
  for (const s of [...sessions].sort((a, b) => b.timestamp - a.timestamp)) {
    const key = s.date.slice(0, 7);
    let group = groups[groups.length - 1];
    if (group?.key !== key) {
      const d = parseISO(s.date);
      group = { key, title: getStrings().format.monthYear(d.getMonth(), d.getFullYear()), mins: 0, data: [] };
      groups.push(group);
    }
    group.mins += s.duration;
    group.data.push(s);
  }
  return groups;
}

// Round axis steps in minutes, with at most four gridlines above zero.
const AXIS_STEPS = [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 1800, 3000, 6000];

export function axisTicks(maxMins, { alwaysMinutes = false } = {}) {
  const step =
    AXIS_STEPS.find((s) => maxMins / s <= 4) ?? Math.ceil(maxMins / 4 / 6000) * 6000;
  const count = Math.max(Math.ceil(maxMins / step), 1);
  const inHours = step >= 60 && !alwaysMinutes;
  return Array.from({ length: count + 1 }, (_, i) => ({
    mins: i * step,
    label: inHours ? `${(i * step) / 60}h` : String(i * step),
  }));
}

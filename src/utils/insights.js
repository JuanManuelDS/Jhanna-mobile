// Turns saved sessions into what the statistics screen shows: a total for the
// week, month or year, a comparison, chart data, and short written insights.
//
// Sessions store the time they ended, so the start is worked out from the
// duration (time spent paused is not known).

import { RATING_QUESTIONS, getScore } from './ratings';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PACE_WEEKS = 8;
const PACE_MARGIN = 0.1;
const MIN_WEEKS_FOR_PACE = 2;
const MIN_SESSIONS_FOR_TREND = 3;
const MIN_MONTH_DAYS_FOR_WEEKDAY = 14;
const MIN_PRACTISED_FOR_WEEKDAY = 4;
const LENGTH_MARGIN_MINS = 2;

export const DAY_PARTS = {
  morning: { title: 'Mornings are your anchor', when: 'in the morning', icon: 'weather-sunny' },
  afternoon: { title: 'Afternoons are your anchor', when: 'in the afternoon', icon: 'weather-partly-cloudy' },
  evening: { title: 'Evenings are your anchor', when: 'in the evening', icon: 'weather-sunset' },
  night: { title: 'Late nights are your anchor', when: 'after midnight', icon: 'weather-night' },
};

// --- Formatting ---

export function formatMins(mins) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatDay(iso) {
  const d = parseISO(iso);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
}

export function sessionStart(session) {
  return new Date(session.timestamp - session.duration * 60000);
}

// The day a session began. It can be the day before `session.date`, the day it
// was saved, which is the one that counts for totals and streaks.
export function sessionStartDay(session) {
  return toISO(sessionStart(session));
}

export function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

// --- Dates ---

export function parseISO(iso) {
  return new Date(iso + 'T00:00:00');
}

function toISO(d) {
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
  const diff = current - previous;
  if (diff === 0) return `The same as ${reference}`;
  return `${formatMins(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${reference}`;
}

function baseStats(sessions, countedDays) {
  return [
    { value: `${daysPractised(sessions)} of ${Math.max(countedDays, 1)}`, label: 'days practised' },
    { value: `${averageOf(sessions)} min`, label: 'average session' },
    { value: `${longestOf(sessions)?.duration ?? 0} min`, label: 'longest session' },
  ];
}

// --- Insights. Each returns null when there is not enough to say. ---

export function dayPartOf(session) {
  const h = sessionStart(session).getHours();
  if (h < 4) return 'night';
  if (h < 12) return 'morning';
  return h < 17 ? 'afternoon' : 'evening';
}

export function mainDayPart(sessions) {
  for (const part of Object.keys(DAY_PARTS)) {
    const count = sessions.filter((s) => dayPartOf(s) === part).length;
    if (count > sessions.length / 2) return { part, count };
  }
  return null;
}

function anchorInsight(sessions) {
  if (sessions.length < MIN_SESSIONS_FOR_TREND) return null;
  const main = mainDayPart(sessions);
  if (!main) return null;
  const { title, when, icon } = DAY_PARTS[main.part];
  return { icon, title, detail: `${main.count} of ${sessions.length} sessions started ${when}.` };
}

function lengthInsight(current, previous, describe) {
  if (Math.min(current.length, previous.length) < MIN_SESSIONS_FOR_TREND) return null;
  const now = averageOf(current);
  const before = averageOf(previous);
  const diff = now - before;
  if (Math.abs(diff) < LENGTH_MARGIN_MINS) {
    return { icon: 'equal', title: 'Your session length is steady', detail: describe(now, before) };
  }
  return diff > 0
    ? { icon: 'trending-up', title: 'Your sessions are getting longer', detail: describe(now, before) }
    : { icon: 'trending-down', title: 'Your sessions are shorter lately', detail: describe(now, before) };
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
  const detail = `You usually reach ${formatMins(usual)} by ${weekday}.`;
  if (now > usual * (1 + PACE_MARGIN)) {
    return { icon: 'trending-up', title: 'Ahead of your usual pace', detail };
  }
  if (now < usual * (1 - PACE_MARGIN)) {
    return { icon: 'trending-down', title: 'A quieter week than usual', detail };
  }
  return { icon: 'equal', title: 'Right on your usual pace', detail };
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
  const monday = mondayOf(todayISO);
  const lastMonday = addDays(monday, -7);
  // Before Monday's session nothing counts yet: this is Sunday and 0 days in.
  const countedDay = lastCountedDay(sessions, todayISO);
  const daysIn = countedDay < monday ? 0 : ((parseISO(countedDay).getDay() + 6) % 7) + 1;
  const weekday = WEEKDAYS[parseISO(countedDay).getDay()];
  const current = between(sessions, monday, todayISO);
  const lastWeek = between(sessions, lastMonday, addDays(monday, -1));
  const lastWeekSoFar = between(sessions, lastMonday, addDays(countedDay, -7));
  const byDate = minsByDate(sessions);

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return {
      date,
      label: WEEKDAYS[(i + 1) % 7].slice(0, 3),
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
    const name = WEEKDAYS[parseISO(fullest.date).getDay()];
    insights.push({
      icon: 'calendar-blank-outline',
      title: fullest.isToday ? 'Today is your fullest day' : `${name} was your fullest day`,
      detail: `${fullest.mins} min across ${plural(count, 'session')}.`,
    });
  }
  const main = current.length > 1 ? mainDayPart(current) : null;
  if (main) {
    const before = lastWeek.filter((s) => dayPartOf(s) === main.part).length;
    insights.push({
      icon: DAY_PARTS[main.part].icon,
      title: `${main.count} of ${current.length} sessions started ${DAY_PARTS[main.part].when}`,
      detail: lastWeek.length
        ? `Last week it was ${before} of ${lastWeek.length}.`
        : 'Last week had no sessions.',
    });
  }

  return {
    heading: 'This week so far',
    total: totalOf(current),
    emptyText: 'No sessions yet this week',
    comparison: difference(
      totalOf(current),
      totalOf(lastWeekSoFar),
      daysIn === 7 ? 'last week' : `by ${weekday} last week`
    ),
    hasEarlier: sessions.some((s) => s.date < monday),
    firstText: 'Your first week of practice',
    chart: { type: 'week', days, hasPrevious: lastWeek.length > 0 },
    stats: baseStats(current, daysIn),
    insights,
  };
}

function monthReview(sessions, todayISO) {
  const today = parseISO(todayISO);
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const firstDay = toISO(new Date(year, month, 1));
  const prevFirst = new Date(year, month - 1, 1);
  const prevLength = daysInMonth(prevFirst.getFullYear(), prevFirst.getMonth());
  const prevStart = toISO(prevFirst);
  const prevName = MONTHS[prevFirst.getMonth()];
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
    lengthInsight(
      current,
      previous,
      (now, before) =>
        now === before
          ? `${now} min on average, the same as in ${prevName}.`
          : `${now} min on average, ${now > before ? 'up' : 'down'} from ${before} in ${prevName}.`
    ),
  ];
  if (
    day >= MIN_MONTH_DAYS_FOR_WEEKDAY &&
    daysPractised(current) >= MIN_PRACTISED_FOR_WEEKDAY
  ) {
    const totals = WEEKDAYS.map((name) => ({ name, sum: 0, count: 0 }));
    for (let i = 0; i < countedDays; i++) {
      const date = addDays(firstDay, i);
      const entry = totals[parseISO(date).getDay()];
      entry.sum += byDate[date] || 0;
      entry.count += 1;
    }
    const fullest = clearWinner(
      totals.map(({ name, sum, count }) => ({ name, mins: Math.round(sum / count) }))
    );
    if (fullest) {
      insights.push({
        icon: 'calendar-blank-outline',
        title: `${fullest.name} is your fullest day`,
        detail: `${fullest.mins} min on a typical ${fullest.name}.`,
      });
    }
  }

  return {
    heading: `${MONTHS[month]} so far`,
    total: totalOf(current),
    emptyText: `No sessions yet in ${MONTHS[month]}`,
    comparison: difference(
      totalOf(current),
      totalOf(previousSoFar),
      countedDays >= prevLength ? `in ${prevName}` : `by this point in ${prevName}`
    ),
    hasEarlier: sessions.some((s) => s.date < firstDay),
    firstText: 'Your first month of practice',
    chart: {
      type: 'month',
      name: MONTHS[month],
      previousName: prevName,
      length: Math.max(daysInMonth(year, month), prevLength),
      current: runningTotal(firstDay, Math.max(countedDays, 1)),
      previous: previous.length ? runningTotal(prevStart, prevLength) : [],
    },
    stats: baseStats(current, countedDays),
    insights,
  };
}

function yearReview(sessions, todayISO) {
  const year = parseISO(todayISO).getFullYear();
  const currentMonth = parseISO(todayISO).getMonth();
  const firstDay = `${year}-01-01`;
  const current = between(sessions, firstDay, todayISO);
  const inMonths = (from, to) =>
    current.filter((s) => {
      const m = parseISO(s.date).getMonth();
      return m >= from && m <= to;
    });

  const months = MONTHS.map((name, i) => ({
    name,
    label: name[0],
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
            `${now} min on average since ${MONTHS[recentFrom]}, ${before} from ${MONTHS[firstMonth]} to ${MONTHS[firstMonth + 2]}.`
        )
      : null;

  const insights = [trend || anchorInsight(current)];
  if (run && run.days > 1) {
    insights.push({
      icon: 'trophy-outline',
      title: `${run.days} days in a row`,
      detail: `Longest streak, ${formatDay(run.start)} to ${formatDay(run.end)}.`,
    });
  }
  if (current.length > 1) {
    insights.push({
      icon: 'clock-outline',
      title: `Longest session: ${longest.duration} min`,
      detail: `${WEEKDAYS[sessionStart(longest).getDay()]}, ${formatDay(sessionStartDay(longest))}.`,
    });
  }

  let highlight = plural(practised.length, 'month') + ' of practice';
  if (practised.length > 1 && fullest) {
    highlight = `${fullest.name} ${fullest.isCurrent ? 'is' : 'was'} your fullest month, ${formatMins(fullest.mins)}`;
  }

  const countedDay = lastCountedDay(sessions, todayISO);
  const lastYearSoFar = between(sessions, `${year - 1}-01-01`, `${year - 1}${countedDay.slice(4)}`);
  const comparison = lastYearSoFar.length
    ? difference(totalOf(current), totalOf(lastYearSoFar), `by this point in ${year - 1}`)
    : null;

  return {
    heading: `${year} so far`,
    total: totalOf(current),
    emptyText: `No sessions yet in ${year}`,
    comparison: comparison ?? highlight,
    note: comparison && current.length ? highlight : null,
    hasEarlier: true,
    chart: { type: 'year', year, months, fullest: fullest ? months.indexOf(fullest) : -1 },
    stats: [
      { value: String(daysPractised(current)), label: 'days practised' },
      { value: `${averageOf(current)} min`, label: 'average session' },
      { value: plural(run?.days ?? 0, 'day'), label: 'longest streak' },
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
  const today = parseISO(todayISO);
  const first = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1);
  const year = first.getFullYear();
  const month = first.getMonth();
  const firstDay = toISO(new Date(year, month, 1));
  const prevFirst = new Date(year, month - 1, 1);
  const lastDay = addDays(firstDay, daysInMonth(year, month) - 1);
  const current = between(sessions, firstDay, monthsBack ? lastDay : todayISO);
  const previous = between(sessions, toISO(prevFirst), addDays(firstDay, -1));
  const prevName = MONTHS[prevFirst.getMonth()].slice(0, 3);

  const questions = RATING_QUESTIONS.map(({ id, name, low, high }) => {
    const average = averageScore(current, id);
    const before = averageScore(previous, id);
    const count = current.filter((s) => getScore(s, id)).length;
    let detail = count ? plural(count, 'session') : 'No scores yet';
    if (before !== null) detail = `${before.toFixed(1)} in ${prevName}`;
    return { id, name, low, high, average: average === null ? '–' : average.toFixed(1), detail };
  });

  const days = Array.from({ length: daysInMonth(year, month) }, (_, i) => {
    const date = addDays(firstDay, i);
    const onDay = current.filter((s) => s.date === date);
    const scores = {};
    for (const { id } of RATING_QUESTIONS) {
      const score = averageScore(onDay, id);
      scores[id] = score === null ? null : Math.round(score);
    }
    return { date, day: i + 1, practised: onDay.length > 0, scores };
  });

  return {
    month: MONTHS[month],
    title: year === today.getFullYear() ? MONTHS[month] : `${MONTHS[month]} ${year}`,
    // Empty cells before the 1st, in weeks that start on Monday.
    offset: (parseISO(firstDay).getDay() + 6) % 7,
    questions,
    days,
  };
}

// How many months back the first rated session is, or 0 when there is none.
export function monthsOfScores(sessions, todayISO) {
  const rated = sessions.filter((s) => RATING_QUESTIONS.some(({ id }) => getScore(s, id)));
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
      group = { key, title: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, mins: 0, data: [] };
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

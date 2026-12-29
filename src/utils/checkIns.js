// The two-week check-in: which sits it covers, and what the app counts in them for
// the AI. The text itself is written in checkInText.js.
//
// A check-in is { startedAt, updatedAt, reflection, copiedAt, plan, step, closedAt }.
// `startedAt` identifies it, `copiedAt` is where the next one begins, and `closedAt` is
// missing while it is in progress.

import { addDays, sessionStartDay, toISO } from './insights';
import { getScore } from './ratings';
import { NO_DIFFICULTY, isLogged, sitPartOf } from './sitLog';
import { clamp } from './timeFormat';

export const CHECK_IN_DAYS = 14;
export const REFLECTION_IDS = ['balance', 'kindness', 'sila'];
export const STEPS = ['add', 'stay', 'back'];

// Minutes of the morning and evening sits, and group sittings a week. It is only for
// comparing: the timer doesn't use it.
export const DEFAULT_PLAN = { morning: 60, evening: 17, group: 1 };
export const PLAN_LIMITS = { morning: 240, evening: 240, group: 14 };

export function normalizePlan(plan) {
  const next = { ...DEFAULT_PLAN };
  for (const [id, max] of Object.entries(PLAN_LIMITS)) {
    if (Number.isFinite(plan?.[id])) next[id] = clamp(Math.round(plan[id]), 0, max);
  }
  if (Number.isFinite(plan?.changedAt)) next.changedAt = plan.changedAt;
  return next;
}

export function planAfter(plan, step) {
  const change = { add: 1, back: -1 }[step] ?? 0;
  if (!plan.evening) return plan;
  return { ...plan, evening: clamp(plan.evening + change, 1, PLAN_LIMITS.evening) };
}

export const openCheckIn = (checkIns) => checkIns.find((c) => !c.closedAt) ?? null;
export const closedCheckIns = (checkIns) => checkIns.filter((c) => c.closedAt);

const dayOf = (timestamp) => toISO(new Date(timestamp));
const byTime = (a, b) => a.timestamp - b.timestamp;
// Where a closed check-in ends and the next one begins.
const endOf = (checkIn) => checkIn.copiedAt ?? checkIn.closedAt;

// The check-in to do now or next, or null until a first sit has been logged:
// { from, dueOn, due, sessions, late }. `from` is a day, and `sessions` the sits since the
// last check-in, or since the first logged sit, so doing it late leaves nothing out.
// `late` are sits from before the last copy that were added by hand after it.
export function getCheckIn(checkIns, sessions, todayISO) {
  const last = closedCheckIns(checkIns).at(-1);
  let covered;
  let from;
  let late = [];
  if (last) {
    const start = endOf(last);
    covered = sessions.filter((s) => s.timestamp > start);
    late = sessions.filter((s) => s.timestamp <= start && s.addedAt > start);
    from = dayOf(start);
  } else {
    const logged = sessions.filter(isLogged).map((s) => s.timestamp);
    if (!logged.length) return null;
    const first = Math.min(...logged);
    covered = sessions.filter((s) => s.timestamp >= first);
    from = sessionStartDay(sessions.find((s) => s.timestamp === first));
  }
  const dueOn = addDays(from, CHECK_IN_DAYS);
  return {
    from,
    dueOn,
    due: todayISO >= dueOn,
    sessions: [...covered].sort(byTime),
    late: late.sort(byTime),
  };
}

// The days and sits that a closed check-in covered.
export function coveredBy(checkIn, checkIns, sessions) {
  const until = endOf(checkIn);
  const before = closedCheckIns(checkIns).filter((c) => c.startedAt < checkIn.startedAt);
  const period = getCheckIn(before, sessions, dayOf(until));
  return {
    from: period?.from ?? dayOf(checkIn.startedAt),
    to: dayOf(until),
    sessions: (period?.sessions ?? []).filter((s) => s.timestamp <= until),
  };
}

// --- Counting ---

const average = (values) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export const averageScore = (sessions, id) =>
  average(sessions.map((s) => getScore(s, id)).filter(Boolean));

// The day that a sit belongs to. One that starts after midnight is still the evening
// sit of the day before.
function sitDay(session) {
  const day = sessionStartDay(session);
  const hour = new Date(session.timestamp - session.duration * 60000).getHours();
  return hour < 4 ? addDays(day, -1) : day;
}

function daysBetween(from, to) {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

// How many days had a sit in this part, of the days that could have had one. The first
// and the last day only count if they had it: the period starts and ends within them.
function countPart(part, sessions, from, to) {
  const own = sessions.filter((s) => sitPartOf(s) === part);
  const satOn = new Set(own.map(sitDay));
  const days = daysBetween(from, to).filter((day) => satOn.has(day) || (day > from && day < to));
  return {
    part,
    sat: satOn.size,
    days: Math.max(days.length, satOn.size),
    minutes: own.length ? Math.round(average(own.map((s) => s.duration))) : 0,
  };
}

// [{ id, count }], the most frequent first.
export function countWords(sessions, wordsOf) {
  const counts = new Map();
  for (const s of sessions) {
    for (const id of wordsOf(s)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

const difficultiesOf = (session) =>
  (session.log?.difficulties ?? []).filter((d) => d.id !== NO_DIFFICULTY);

// Every difficulty with how often it came up, how often it was the main one, and what
// was done about it, with the average equanimity of those sits.
export function countDifficulties(sessions) {
  return countWords(sessions, (s) => difficultiesOf(s).map((d) => d.id)).map(({ id, count }) => {
    const having = sessions.filter((s) => difficultiesOf(s).some((d) => d.id === id));
    const didOf = (s) => difficultiesOf(s).find((d) => d.id === id).did;
    return {
      id,
      count,
      main: having.filter((s) => difficultiesOf(s)[0].id === id).length,
      mornings: having.filter((s) => sitPartOf(s) === 'morning').length,
      responses: countWords(having, (s) => [didOf(s)].filter(Boolean)).map((r) => ({
        ...r,
        equanimity: averageScore(having.filter((s) => didOf(s) === r.id), 'equanimity'),
      })),
    };
  });
}

export function countPeriod(sessions, from, to) {
  const weeks = [];
  for (let start = from; start <= to; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    // A sit after midnight can belong to the day before the period.
    const own = sessions.filter(
      (s) => (start === from || sitDay(s) >= start) && sitDay(s) <= end
    );
    // The last week can be a single day without a sit yet.
    if (own.length || addDays(start, 1) <= to) {
      weeks.push({ from: start, to: end < to ? end : to, sessions: own });
    }
  }
  return {
    parts: ['morning', 'evening'].map((part) => countPart(part, sessions, from, to)),
    groups: sessions.filter((s) => s.group).length,
    logged: sessions.filter(isLogged).length,
    difficulties: countDifficulties(sessions),
    weeks,
  };
}

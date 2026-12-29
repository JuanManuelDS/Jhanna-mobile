// Sessions added by hand, for meditations done without the timer. A form's values are
// { date, startMinutes, duration, group }, with `startMinutes` counted from midnight.
// `group` is true for a group sitting.

import { addDays, sessionStart, toISO } from './insights';
import { clamp } from './timeFormat';

export const DURATION_MIN = 1;
export const DURATION_MAX = 240;
export const DURATION_STEP = 5;
const START_STEP = 15;
const FIRST_DURATION = 30;

const minutesOf = (date) => date.getHours() * 60 + date.getMinutes();

export function startDate({ date, startMinutes }) {
  const start = new Date(`${date}T00:00:00`);
  start.setHours(0, startMinutes);
  return start;
}

export function endTime(values) {
  return startDate(values).getTime() + values.duration * 60000;
}

// Repeats the time and length added last, on the latest day when that has already
// ended. The first time, it suggests a meditation that ended just now.
export function suggestValues(lastAdded, now = new Date()) {
  if (lastAdded) {
    const today = { date: toISO(now), ...lastAdded };
    return endTime(today) <= now.getTime() ? today : { ...today, date: addDays(today.date, -1) };
  }
  const start = new Date(now.getTime() - FIRST_DURATION * 60000);
  return {
    date: toISO(start),
    startMinutes: Math.floor(minutesOf(start) / 5) * 5,
    duration: FIRST_DURATION,
  };
}

export function valuesOf(session) {
  return {
    date: session.date,
    startMinutes: minutesOf(sessionStart(session)),
    duration: session.duration,
    group: session.group === true,
  };
}

// Moves to the next or previous quarter of an hour.
export function stepStart(startMinutes, direction) {
  const quarter =
    direction > 0
      ? Math.floor(startMinutes / START_STEP) + 1
      : Math.ceil(startMinutes / START_STEP) - 1;
  return clamp(quarter * START_STEP, 0, 24 * 60 - START_STEP);
}

export function endsInFuture(values, now = Date.now()) {
  return endTime(values) > now;
}

// The first session that took place at the same time, if any. Less than a minute in
// common doesn't count, because the form only knows whole minutes.
export function findOverlap(values, sessions) {
  const from = startDate(values).getTime() + 60000;
  const to = endTime(values) - 60000;
  return sessions.find((s) => sessionStart(s).getTime() <= to && s.timestamp >= from) ?? null;
}

// Sessions are told apart by their timestamp, so it never repeats one in `taken`.
// That includes deleted ones, or adding the same session again would find it deleted.
// `date` is the day it began, the one chosen in the form, even if it ended after midnight.
export function createManualSession(values, taken) {
  const used = new Set(taken.map((s) => s.timestamp));
  let timestamp = endTime(values);
  while (used.has(timestamp)) timestamp++;
  const session = { date: values.date, duration: values.duration, timestamp, manual: true };
  return values.group ? { ...session, group: true } : session;
}
